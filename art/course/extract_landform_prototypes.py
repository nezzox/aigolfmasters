"""Pack only self-contained Blender fescue/shore prototypes, without altering geometry."""
import copy
import json
from pathlib import Path
import struct

assets = Path(__file__).resolve().parents[2] / "golf-render-lab/assets"
out = {"asset": {"version": "2.0", "generator": "Blender prototype subset"},
       "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
       "materials": [], "bufferViews": [], "accessors": [], "buffers": []}
blob = bytearray()

def push(key, value):
    out[key].append(value)
    return len(out[key]) - 1

for name, prefix in [("pebble-7-dryland", "Fescue_Prototype_"), ("blender-coastal-props", "Shore_Stone_")]:
    raw = (assets / (name + ".glb")).read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    binary = memoryview(raw)[28+size:]
    maps = {key: {} for key in ("accessors", "bufferViews", "materials")}

    def ref(key, old):
        if old in maps[key]:
            return maps[key][old]
        value = copy.deepcopy(doc[key][old])
        if key == "accessors":
            assert "sparse" not in value
            if "bufferView" in value:
                value["bufferView"] = ref("bufferViews", value["bufferView"])
        elif key == "bufferViews":
            assert value["buffer"] == 0 and not value.get("extensions")
            start = value.get("byteOffset", 0)
            blob.extend(b'\0' * (-len(blob) % 4))
            value["byteOffset"] = len(blob)
            blob.extend(binary[start:start + value["byteLength"]])
        else:
            assert "Texture" not in json.dumps(value)
        index = push(key, value)
        maps[key][old] = index
        return index

    for source in doc["nodes"]:
        if not source.get("name", "").startswith(prefix):
            continue
        node = copy.deepcopy(source)
        assert not node.get("children")
        # Prototypes are instanced at mapped terrain points by the browser.
        for key in ("rotation", "translation", "scale", "matrix"):
            node.pop(key, None)
        mesh = copy.deepcopy(doc["meshes"][node["mesh"]])
        for p in mesh["primitives"]:
            p["attributes"] = {key: ref("accessors", val) for key, val in p["attributes"].items()}
            p["indices"] = ref("accessors", p["indices"])
            p["material"] = ref("materials", p["material"])
            if "extensions" in p:
                extension = "KHR_draco_mesh_compression"
                assert list(p["extensions"]) == [extension]
                d = p["extensions"][extension]
                d["bufferView"] = ref("bufferViews", d["bufferView"])
                out["extensionsUsed"] = out["extensionsRequired"] = [extension]
        node["mesh"] = push("meshes", mesh)
        out["scenes"][0]["nodes"].append(push("nodes", node))

assert len(out["nodes"]) == 11
out["buffers"].append({"byteLength": len(blob)})
blob.extend(b'\0' * (-len(blob) % 4))
meta = json.dumps(out, separators=(",", ":")).encode()
meta += b' ' * (-len(meta) % 4)
header = struct.pack("<4sII", b"glTF", 2, 28+len(meta)+len(blob))
(assets / "blender-landform-prototypes.glb").write_bytes(
    header + struct.pack("<I4s", len(meta), b"JSON") + meta + struct.pack("<I4s", len(blob), b"BIN\0") + blob
)
