// Source for the inline menu art. Regenerate with the project cute-icon studio.
import things from '../.agents/skills/cute-icon/icons/examples/things.mjs';
import food from '../.agents/skills/cute-icon/icons/examples/food.mjs';
import simple from '../.agents/skills/cute-icon/icons/examples/simple.mjs';
import app from '../.agents/skills/cute-icon/icons/examples/app.mjs';

export default kit => {
  const {A,H,R,L,C,P,k,star,face,pinks,poly}=kit;
  const {home,chat,settings,calendar,heart}=simple(kit).simple;
  const {clock,globe}=app(kit).simple;
  const {trophy,fire,television,potion}=things(kit).cute;
  const {ramen,popcorn}=food(kit).cute;
  const key='0|12 y-2|26 y3|43|100';
  const hit='0 s.1|22 s.1|38 s1.1 o1|58 o1|77 s.2|100 s.1';
  const crest=P(star(32,29,13,7,5,0,2),k.sun);
  return {
    simple:{home,chat,settings,calendar,heart,clock,globe,
      quests:[1.7,{
        scroll:'0|10 h.94|26 y-5|42 y1|55|100',
        tick:'0 d100|28 d100|30 d100 o1|64 o1|82 o1|93|100 d100',
        seal:'0|27|52 y-7 r30|70 y1|85|100'
      },[
        A('scroll',32,56,R(10,7,44,51,10,k.cream),L('M20 20H42M20 30H32',k.orange,5),
          H('tick',26,42,kit.DL('M18 41L24 47L34 37',k.mintD,5))),
        A('seal',47,45,C(47,45,12,k.berry),P(star(47,45,8,4,5,0,1),k.sun))
      ]],
      sparkle:[1.6,{
        charge:'0|10 s.84|32 s1.08 r-12|55 r8|75|100',
        launch:'0|12 y5|35 y-10 x5|56 y2|78|100',
        tail:'0 h.1|22 h.1|34 h1 o1|54 h.6 o1|71 h.1|100 h.1'
      },[
        H('tail',32,40,L('M20 54L26 42M35 58L39 46',k.coral,6)),
        A('launch',32,31,A('charge',32,31,P(star(32,31,29,16,5,0,4),k.sun),
          P(poly('35,15 21,33 31,33 28,46 44,25 34,25',2),k.orangeD)))
      ]]
    },
    cute:{trophy,fire,television,potion,ramen,popcorn,
      pad:[1.8,{press:key,light:hit,blink:'0|20 x3|38 h.5|66 h.5|78|100'},[
        P('M32 14C42 14 48 10 53 17C58 24 64 50 57 54C49 59 45 45 38 45H26C19 45 15 59 7 54C0 50 6 24 11 17C16 10 22 14 32 14Z',k.grape),
        L('M12 26H22M17 21V31',k.fog,4),
        A('press',47,25,C(44,28,4,k.sun),C(51,21,4,k.coral)),
        H('light',44,28,C(44,28,4,k.mint)),face(32,36,{...pinks,gap:9})
      ]],
      vault:[1.9,{
        lid:'0|10 y2|28 y-11 r-7|58 y-11 r-7|72 y1|86|100',
        prize:'0 s.1|21 s.1|38 y-16 o1|50 y-14 o1|67 s.1|100 s.1',
        box:'0|10 h.93|26 h1.04|45|70|77 h.9|91|100',blink:'0|15 y-2|48 h.5|75|100'
      },[
        H('prize',32,29,crest),
        A('box',32,57,R(9,23,46,34,9,k.sky),R(28,24,8,33,2,k.cream),face(32,40,{...pinks,gap:14})),
        A('lid',32,26,L('M32 18C13 -1 10 20 32 18C54 20 51 -1 32 18',k.sun,6),R(5,17,54,12,5,k.blue))
      ]]
    }
  };
}
