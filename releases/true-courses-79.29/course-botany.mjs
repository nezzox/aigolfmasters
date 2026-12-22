import {landscapeProfile} from './course-landscape.mjs';

const habitat=(herb,seed,stone,gravel,leaf,bloom)=>{
 const total=herb+seed+stone;
 if(total>.85)throw new RangeError('Habitat requires ordinary grass between accent plants.');
 return Object.freeze({herb,seed,stone,gravel:Object.freeze(gravel),leaf:Object.freeze(leaf),bloom:Object.freeze(bloom)});
};
// Relative prevalence and dry-weather colour of local, modelled species,
// not a botanical inventory. This table only influences rendered cover.
const region=Object.freeze({
 25:habitat(0,0,0,[.18,.23,.33],[.22,.34,.56],[.56,.43,.70]),
 24:habitat(.26,.26,0,[.40,.43,.43],[.37,.44,.32],[.60,.43,.58]),
 20:habitat(.14,.12,0,[.44,.43,.48],[.35,.49,.33],[.73,.54,.73]),
 21:habitat(.055,.11,0,[.29,.27,.39],[.29,.44,.38],[.47,.60,.69]),
 22:habitat(.14,.09,0,[.49,.43,.31],[.32,.47,.29],[.70,.57,.33]),
 23:habitat(.28,.11,0,[.34,.38,.26],[.29,.53,.27],[.73,.54,.46]),
 19:habitat(.022,.095,0,[.310,.273,.242],[.379,.400,.241],[.595,.490,.302]), // Grass thins at the volcanic ash line
 18:habitat(.05,.18,0,[.48,.37,.27],[.43,.39,.24],[.69,.55,.31]), // Ashfall: dry seed stalks
 17:habitat(.05,.06,0,[.40,.41,.45],[.32,.45,.32],[.55,.59,.37]), // Maintained greenway
 16:habitat(.05,.13,.19,[.62,.45,.29],[.40,.41,.19],[.77,.57,.30]), // Copper Spires: sage and dry stone
 14:habitat(.05,.13,.06,[.58,.65,.70],[.37,.52,.46],[.58,.68,.67]), // Frosted Arctic grass
 15:habitat(.02,.05,0,[.40,.43,.48],[.30,.44,.33],[.48,.61,.41]), // Maintained indoor turf
 1:habitat(.05,.13,.29,[.58,.48,.34],[.39,.40,.22],[.72,.59,.32]), // Desert: stone, dry bunchgrass
 2:habitat(.24,.18,.13,[.52,.46,.32],[.27,.41,.29],[.72,.59,.38]), // Sandbelt heath
 3:habitat(.28,.29,.02,[.31,.30,.21],[.25,.44,.28],[.49,.47,.29]), // Wetlands
 4:habitat(.23,.18,.035,[.44,.36,.25],[.30,.46,.24],[.57,.45,.32]), // Georgia pine litter
 5:habitat(.29,.15,.06,[.42,.37,.31],[.30,.44,.23],[.59,.48,.31]), // Atlantic woodland
 6:habitat(.12,.30,.17,[.51,.44,.31],[.33,.42,.22],[.68,.56,.35]), // Sandhills wiregrass
 7:habitat(.17,.17,.03,[.42,.39,.31],[.31,.47,.23],[.59,.47,.29]), // Open maintained park
 8:habitat(.21,.25,.07,[.45,.41,.33],[.38,.42,.24],[.67,.53,.30]), // Scottish/Irish links
 9:habitat(.22,.22,.11,[.48,.43,.33],[.34,.46,.25],[.67,.54,.34]), // Windy cliffs
 10:habitat(.21,.26,.13,[.44,.36,.24],[.35,.44,.24],[.63,.48,.26]), // Iberian heath
 13:habitat(.22,.19,.085,[.42,.42,.40],[.33,.44,.28],[.62,.49,.59]), // Nordic pine and heather
 12:habitat(.20,.15,.046,[.45,.42,.40],[.30,.50,.30],[.79,.54,.67]), // Sakura spring understory
 11:habitat(.22,.27,.11,[.48,.43,.36],[.36,.44,.30],[.66,.52,.33]), // Monterey coastal scrub
});
export function courseBotany(id){
 const code=id==='st-andrews-old'?8:id==='pebble-beach'?11:landscapeProfile(id).code;
 return region[code];
}

// Arid waste can have sparse native debris without inheriting the dense
// irrigated rough. Keep existing gameplay classifications untouched.
const desertGround=new Set([null,undefined,'scrub','heath','rock','bare_rock','grassland']);
export function decorationLie(physical,mapped,arid){
 if(!arid||!['rough','heavy'].includes(physical))return physical;
 return desertGround.has(mapped)?'desert':physical;
}
