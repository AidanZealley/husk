import { body } from './body'
import { belt, boots, bracers } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

export const leather: GearSet = {
  colors: { body: '#342822', trim: '#884526', edge: '#b08a51', alloy: '#898688', bone: '#cc8a63', cloth: '#c5af89', glass: '#38201b', spark: '#733c2b', glow: '#ffc57b', aura: '#38e0d0' },
  finish: { trim: 'matte', glass: 'matte', spark: 'matte' },
  helm({ head }, p) {
    const { loft, sweep } = forge(head)
    const { bone: skin, glass: hair, spark: shadow } = p
    loft(skin, [[-128,28,39,61],[-111,58,65,40],[-72,78,87,16],[-28,87,103,3],[3,88,96,4],[28,90,107],[79,83,95,-7],[118,37,55,-8]], undefined, 22)
    loft(skin, [[-50,16,12,108],[-40,18,22,111],[7,9,12,101],[28,15,13,93]], undefined, 10)
    sweep(shadow, [[-32,-78,97,1],[0,-75,105,4],[32,-78,97,1]])
    for (const s of SIDES) {
      sweep(hair, [[s*12,8,105,5],[s*45,17,96,8],[s*70,12,72,1]])
      sweep(shadow, [[s*16,-6,102,1],[s*40,-6,95,6],[s*63,-3,77,1]])
      sweep(hair, [[s*38,-3,97,6],[s*38,-10,97,5]])
      sweep(skin, [[s*81,-54,4,9],[s*91,-19,0,16],[s*86,6,-4,10]])
      sweep(hair, [[s*83,-54,23,2],[s*81,29,24,19],[s*58,88,30,32]])
    }
    loft(hair, [[-96,56,46,-56],[-42,85,74,-46],[45,101,113,-9],[100,93,115,-16,-13],[140,69,82,-30,-14],[158,3,6,-47,-12]], undefined, 20)
    sweep(hair, [[-89,1,66,1],[-76,53,87,24],[-36,92,94,44],[35,110,64,38],[80,70,38,11]], 10)
    sweep(hair, [[-48,32,105,0],[-17,76,109,24],[39,94,87,26],[80,43,53,9]])
  },
  chest(j, p) {
    body(j, p)
    const { loft, sweep } = forge(j.chest)
    loft(p.bone, [[462,78,86],[539,81,88,8],[640,69,81,25]])
    loft(p.cloth, [[370,232,173],[455,242,154],[521,162,105],[562,95,92]])
    loft(p.trim, [[-141,201,158,0,0,33],[-30,174,136],[110,162,127],[277,199,145],[380,234,186],[447,230,157],[494,191,114,0,0,83]])
    sweep(p.body, [[-188,476,79,28],[-118,399,162,29],[0,293,169,29],[122,172,96,27],[164,89,21,24]])
    for (const [k,s] of LIMBS) {
      sweep(p.trim, [[s*143,402,145,32],[s*154,499,77,34],[s*151,528,-25,33],[s*142,425,-128,31]])
      forge(j[`upper${k}`]).loft(p.cloth, [[-302,57,58],[-265,74,81],[-159,83,83],[-65,95,101],[19,92,99],[66,60,61],[86,5,5]], p.cloth)
    }
    belt(j, p.body, p.edge, 195, 58)
    boots(j, p.trim, p.body, 397)
    bracers(j, p.trim, p.body, 67)
  },
  cloak: { width: .18, length: .4, lean: 0, stiff: 0, flare: 0, weave: () => null },
  arms: {
    blade(j, p) {
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.body, [[-217,31,30],[126,29,26]])
      loft(p.edge, [[-272,1,1],[-227,47,43],[-190,33,31]])
      sweep(p.alloy, [[-188,158,0,12],[-130,121,0,23],[0,108,0,39],[130,121,0,23],[188,158,0,12]])
      loft(p.alloy, [[115,72,22],[286,69,22],[1580,41,15],[1900,0,0]], undefined, 6)
    },
    sidearm(j, p) {
      const { sweep } = forge(j)
      sweep(p.trim, [[0,-118,-88,33],[0,-72,-45,43],[0,45,0,39],[0,46,191,26]])
      sweep(p.alloy, [[0,71,-61,26],[0,77,78,42],[0,77,378,28],[0,77,401,37],[0,77,401,20]], 10)
      sweep(p.body, [[0,77,401,21],[0,77,394,0]])
      sweep(p.edge, [[0,51,-35,15],[0,128,-58,17],[0,149,-25,13]])
    },
  },
}
