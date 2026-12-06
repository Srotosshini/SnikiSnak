// the things they steal and eat, in the same soft look as the characters

import * as THREE from "three";
import { cuteMat, outline } from "./cuteFace";
import { bare, css, forLevels, painted, petal, round, sculpt, soft, tube } from "./soft";

const C = {
  gold: 0xf2b544, goldDeep: 0xc98a2a, goldShine: 0xfff0b8,
  silver: 0xd8dde6, silverDeep: 0x9aa2b2,
  honey: 0xf0a12e, honeyDeep: 0xc9781c, glass: 0xf6d27a,
  cloth: 0xe8829a, clothLight: 0xfff3e2, string: 0x8a5a3c,
  paper: 0xfff3e2, ink: 0x4a3326,
  blue: 0x4a6fd1, blueLight: 0x8fa9f0,
  sock: 0xe8829a, sockLight: 0xfff3e2,
  berry: 0xe0485a, seed: 0xffe08a, leaf: 0x6fbf5a,
  cheese: 0xf6cf55, cheeseDeep: 0xd9a92e,
  blueberry: 0x4f63c7, blueberryDeep: 0x2f3a80,
};

const OUTLINE = 0.012;
// finish a model: brown outline, then the plain lit material the levels use
function finish(g: THREE.Group, light = 1): THREE.Group {
  outline(g, OUTLINE);
  forLevels(g, light);
  return g;
}

// a little four-pointed twinkle
function twinkle(size: number, color = 0xffffff): THREE.Mesh {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? size * 0.28 : size;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return bare(new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
}

// one painted crust for every croissant
let crust: THREE.MeshToonMaterial | null = null;

// a crescent of puffy pastry lobes lying on the floor. used by the golden croissant and the bakery ones
export function croissantShape(): THREE.Group {
  const LOBES = 5;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24, a = (k - 0.5) * 3.3;
    const tip = Math.abs(k - 0.5) * 2, r = 0.17 * (1 - 0.22 * tip ** 3);
    pts.push(new THREE.Vector3(Math.sin(a) * r, -0.035 * tip ** 3, Math.cos(a) * r - 0.1));
  }
  crust ??= painted(512, 64, C.gold, (g) => {
    for (let i = 0; i <= LOBES; i++) {
      // a darker groove between two lobes, the tops are a bit lighter
      g.fillStyle = css(C.goldDeep);
      g.fillRect((512 * (i + 0.5)) / (LOBES + 1) - 8, 0, 16, 64);
      g.fillStyle = css(C.goldShine);
      g.fillRect((512 * i) / (LOBES + 1) + 22, 26, 26, 12);
    }
  });
  const g = new THREE.Group();
  const body = tube(pts, (k) => {
    const fat = 0.012 + 0.092 * Math.sin(Math.PI * k) ** 1.1;
    return fat * (1 + 0.16 * Math.cos(k * Math.PI * 2 * (LOBES + 1)));
  }, crust);
  body.scale.set(1, 0.8, 1);
  body.position.y = 0.07;
  g.add(body);
  return g;
}

// THE GOLDEN CROISSANT: glazed, glowing and sparkling
export function buildGoldenCroissant(): THREE.Group {
  const g = croissantShape();
  for (const [x, y, z, s] of [[0.13, 0.19, 0.02, 0.05], [-0.15, 0.15, -0.04, 0.035], [0.02, 0.21, -0.08, 0.03], [-0.04, 0.17, 0.08, 0.04]]) {
    const t = twinkle(s, 0xfff6c8);
    t.position.set(x, y, z);
    t.name = "twinkle";
    g.add(t);
  }
  return finish(g, 1.1);
}

// the silver thimble, covered in little dimples
function thimble(): THREE.Group {
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20;
    if (k < 0.12) prof.push(new THREE.Vector2(0.098, k * 0.15));
    else if (k < 0.7) prof.push(new THREE.Vector2(0.09 - 0.012 * ((k - 0.12) / 0.58), 0.018 + (k - 0.12) * 0.22));
    else { const a = ((k - 0.7) / 0.3) * Math.PI / 2; prof.push(new THREE.Vector2(0.078 * Math.cos(a), 0.146 + 0.06 * Math.sin(a))); }
  }
  prof.push(new THREE.Vector2(0, 0.206));
  const metal = painted(256, 256, C.silver, (g) => {
    g.fillStyle = css(C.silverDeep);
    for (let row = 0; row < 9; row++) for (let col = 0; col < 16; col++) {
      g.beginPath();
      g.arc((col + (row % 2) * 0.5) * 16 + 4, 40 + row * 22, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = css(0xffffff);
    g.fillRect(56, 30, 10, 200);
    g.fillStyle = css(C.silverDeep);
    g.fillRect(0, 0, 256, 18);
  });
  const g = new THREE.Group();
  g.add(soft(new THREE.LatheGeometry(prof, 32), metal));
  g.add(soft(new THREE.TorusGeometry(0.099, 0.012, 8, 32).rotateX(Math.PI / 2), cuteMat(C.silver), 0, 0.012, 0));
  return finish(g, 1.05);
}

// a fat jar of honey with a gingham cloth lid, a label with a bee on it, and a drip
function honeyJar(): THREE.Group {
  const g = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const k = i / 18;
    const r = 0.16 * Math.sin(Math.PI * Math.min(1, 0.18 + k * 0.82)) ** 0.35;
    prof.push(new THREE.Vector2(Math.max(0.12, r) * (k > 0.9 ? 0.82 : 1), k * 0.3));
  }
  prof.unshift(new THREE.Vector2(0, 0));
  prof.push(new THREE.Vector2(0, 0.3));
  const jarMat = painted(512, 256, C.honey, (g) => {
    g.fillStyle = css(C.glass);
    for (const x of [40, 296]) g.fillRect(x, 60, 22, 130);
    for (const at of [0, 256]) { g.save(); g.translate(at, 0); label(g); g.restore(); }
  });
  function label(g: CanvasRenderingContext2D): void {
    // the label, round the front
    g.fillStyle = css(C.paper);
    g.beginPath();
    g.ellipse(128, 128, 78, 54, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css(C.ink);
    g.font = "bold 30px sans-serif";
    g.textAlign = "center";
    g.fillText("HONEY", 128, 118);
    // the bee: yellow and brown stripes, white wings
    g.fillStyle = css(0xffffff);
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 10, 136, 9, 7, s * 0.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = css(0xf6cf55);
    g.beginPath(); g.ellipse(128, 150, 17, 11, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = css(C.ink);
    for (const x of [122, 133]) g.fillRect(x, 140, 4, 21);
  }
  g.add(soft(new THREE.LatheGeometry(prof, 32), jarMat));
  // the cloth over the lid, tied with string, with a frilly edge
  const gingham = painted(128, 128, C.clothLight, (g) => {
    g.fillStyle = css(C.cloth);
    g.globalAlpha = 0.7;
    for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, 128); g.fillRect(0, i * 16, 128, 16); }
  });
  g.add(soft(round(), gingham, 0, 0.305, 0, 0.145, 0.045, 0.145));
  const frill = new THREE.LatheGeometry([new THREE.Vector2(0.13, 0.03), new THREE.Vector2(0.17, -0.025), new THREE.Vector2(0.175, -0.05)], 28);
  g.add(soft(sculpt(frill, (p) => { const a = Math.atan2(p.z, p.x); p.y += 0.008 * Math.sin(a * 9); }), gingham, 0, 0.29, 0));
  g.add(soft(new THREE.TorusGeometry(0.133, 0.009, 6, 32).rotateX(Math.PI / 2), cuteMat(C.string), 0, 0.272, 0));
  // a drip of honey down the side
  for (const [a, len] of [[0.6, 0.06], [2.6, 0.04], [4.4, 0.07]]) {
    const x = Math.cos(a) * 0.137, z = Math.sin(a) * 0.137;
    g.add(soft(new THREE.CapsuleGeometry(0.012, len, 4, 8), cuteMat(C.honeyDeep), x, 0.262 - len / 2, z));
  }
  return finish(g, 1);
}

// the golden pen nib: the classic shape, with its slit and the little round hole
function penNib(): THREE.Group {
  const s = new THREE.Shape();
  s.moveTo(0, 0.2);
  s.bezierCurveTo(0.012, 0.15, 0.06, 0.09, 0.062, 0.02);
  s.lineTo(0.05, -0.02); s.lineTo(-0.05, -0.02); s.lineTo(-0.062, 0.02);
  s.bezierCurveTo(-0.06, 0.09, -0.012, 0.15, 0, 0.2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 16 });
  // curved like a real nib
  const nibGeo = sculpt(geo, (p) => { p.z -= 1.4 * p.x * p.x; });
  const g = new THREE.Group();
  const nib = soft(nibGeo, cuteMat(C.gold));
  const ink = new THREE.MeshBasicMaterial({ color: C.ink });
  const slit = bare(new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.1, 0.03), ink));
  slit.position.set(0, 0.15, 0.007);
  const hole = bare(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 14).rotateX(Math.PI / 2), ink));
  hole.position.set(0, 0.095, 0.007);
  // the collar it sits in
  nib.add(slit, hole);
  nib.add(soft(round(), cuteMat(C.goldShine), -0.03, 0.06, 0.02, 0.008, 0.035, 0.004));
  const holder = new THREE.Group();
  holder.add(nib);
  holder.scale.setScalar(1.5);
  holder.rotation.set(-0.9, 0, 0.4);
  holder.position.y = 0.1;
  g.add(holder);
  return finish(g, 1.05);
}

// a big sewing button with a raised rim and four holes, on its edge so it shows as it turns
function blueButton(): THREE.Group {
  const prof = [
    [0, -0.03], [0.115, -0.03], [0.132, -0.018], [0.13, 0.018], [0.115, 0.03], [0.09, 0.022], [0.07, 0.012], [0, 0.012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const button = new THREE.Group();
  button.add(soft(new THREE.LatheGeometry(prof, 40), cuteMat(C.blue)));
  button.add(soft(new THREE.TorusGeometry(0.11, 0.012, 8, 40).rotateX(Math.PI / 2), cuteMat(C.blueLight), 0, 0.03, 0));
  const ink = new THREE.MeshBasicMaterial({ color: 0x24305e });
  for (const [hx, hz] of [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.03], [0.03, 0.03]]) {
    button.add(bare(soft(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), ink, hx, 0, hz)));
  }
  // a loop of thread still through two of the holes
  const thread = soft(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI), cuteMat(0xfff3e2), 0, 0.014, -0.03);
  thread.rotation.set(0, Math.PI / 2, 0);
  button.add(bare(thread));
  button.rotation.x = Math.PI / 2;
  button.position.y = 0.15;
  const g = new THREE.Group();
  g.add(button);
  return finish(g, 1.05);
}

// the sparkly sock: stripes, a pink heel and toe, a ribbed top, and glitter
function sparklySock(): THREE.Group {
  const pts = [[0, 0.32, -0.04], [0, 0.2, -0.04], [0, 0.1, -0.03], [0, 0.055, 0.01], [0, 0.05, 0.09], [0, 0.055, 0.16]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const knit = painted(512, 64, C.sockLight, (g) => {
    g.fillStyle = css(C.sock);
    for (const at of [0.12, 0.26, 0.4]) g.fillRect(512 * at, 0, 512 * 0.07, 64);
    g.fillRect(512 * 0.56, 0, 512 * 0.14, 64); // heel
    g.fillRect(512 * 0.86, 0, 512 * 0.14, 64); // toe
    g.fillStyle = css(0xf2c14e);
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 512, (i * 37) % 64, 5, 5);
  });
  const g = new THREE.Group();
  g.add(tube(pts, (k) => (k > 0.93 ? 0.066 * Math.sqrt(Math.max(0, (1 - k) / 0.07)) : 0.066), knit));
  g.add(soft(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24, 1, true), cuteMat(C.sockLight), 0, 0.32, -0.04));
  for (const [x, y, z, s] of [[0.07, 0.24, 0, 0.03], [-0.07, 0.15, -0.02, 0.025], [0.05, 0.1, 0.12, 0.022]]) {
    const t = twinkle(s, 0xffe08a);
    t.position.set(x, y, z);
    g.add(t);
  }
  return finish(g, 1);
}

export function buildLoot(model: string): THREE.Group {
  switch (model) {
    case "thimble": { const g = thimble(); g.scale.setScalar(1.25); return g; }
    case "honey_jar": return honeyJar();
    case "pen_nib": return penNib();
    case "croissant": { const g = buildGoldenCroissant(); g.scale.setScalar(1.25); const w = new THREE.Group(); w.add(g); return w; }
    case "sock": return sparklySock();
    case "blue_button": return blueButton();
    default: {
      const g = new THREE.Group();
      g.add(soft(round(), cuteMat(C.gold), 0, 0.08, 0, 0.08));
      return finish(g);
    }
  }
}

// food (Level 5): a strawberry, a wedge of cheese, or a little heap of blueberries
export function buildFood(kind: string): THREE.Group {
  const g = new THREE.Group();
  if (kind === "strawberry") {
    const seeds = painted(256, 128, C.berry, (c) => {
      c.fillStyle = css(C.seed);
      for (let row = 1; row < 7; row++) for (let col = 0; col < 12; col++) {
        c.beginPath();
        c.ellipse((col + (row % 2) * 0.5) * 21.3, 18 + row * 15, 2.4, 3.6, 0, 0, Math.PI * 2);
        c.fill();
      }
    });
    const berry = sculpt(new THREE.SphereGeometry(1, 28, 20), (p) => {
      const down = THREE.MathUtils.smoothstep(-p.y, -0.2, 1);
      const w = 1 - 0.55 * down;
      p.set(p.x * 0.12 * w, p.y * 0.13 - 0.03 * down, p.z * 0.12 * w);
    });
    g.add(soft(berry, seeds, 0, 0.15, 0));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = soft(petal(0.03, 0.09), cuteMat(C.leaf), Math.cos(a) * 0.045, 0.27, Math.sin(a) * 0.045, 1, 1, 0.35);
      leaf.rotation.set(0, -a, Math.PI / 2 - 0.3);
      leaf.rotation.order = "YZX";
      g.add(leaf);
    }
    g.add(soft(new THREE.CylinderGeometry(0.008, 0.01, 0.06, 6), cuteMat(C.leaf), 0, 0.3, 0));
  } else if (kind === "cheese") {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0.3, 0); s.lineTo(0, 0.18); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 });
    geo.translate(-0.1, 0.015, -0.08);
    g.add(soft(geo, cuteMat(C.cheese)));
    for (const [x, y, z, r] of [[-0.04, 0.06, 0.097, 0.025], [0.07, 0.035, 0.097, 0.018], [-0.06, 0.13, -0.097, 0.02], [0.02, 0.05, -0.097, 0.026]]) {
      g.add(bare(soft(round(), cuteMat(C.cheeseDeep), x, y, z, r, r, 0.008)));
    }
  } else {
    for (const [x, y, z] of [[0, 0.06, 0], [0.11, 0.06, 0.03], [-0.1, 0.06, 0.04], [0.02, 0.06, -0.11], [0.01, 0.16, 0.0]] as const) {
      const b = new THREE.Group();
      b.add(soft(round(), cuteMat(C.blueberry), 0, 0, 0, 0.065, 0.058, 0.065));
      // the little star crown on top
      const crown = twinkle(0.02, C.blueberryDeep);
      crown.rotation.x = -Math.PI / 2;
      crown.position.y = 0.059;
      b.add(crown);
      b.position.set(x, y, z);
      g.add(b);
    }
  }
  return finish(g);
}

export interface RoombaModel {
  root: THREE.Group;
  // everything that wobbles when it bonks into something
  body: THREE.Group;
  eyes: THREE.Object3D[];
  brushes: THREE.Object3D[];
  light: THREE.Mesh;
}

// the Roomba (Level 7): a round little robot with sleepy eyes, spinning side brushes and a bow
export function buildRoomba(): RoombaModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // a soft puck, a bit domed on top
  const prof: THREE.Vector2[] = [new THREE.Vector2(0, 0.02)];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI / 2;
    prof.push(new THREE.Vector2(0.3 + 0.05 * Math.cos(a - Math.PI / 2 + Math.PI / 2) * Math.cos(a), 0.02 + 0.12 * Math.sin(a)));
  }
  prof.push(new THREE.Vector2(0.22, 0.15), new THREE.Vector2(0, 0.16));
  body.add(soft(new THREE.LatheGeometry(prof, 48), cuteMat(0xfff3e2)));
  // the pink bumper round the front
  body.add(soft(new THREE.TorusGeometry(0.345, 0.022, 10, 40, Math.PI).rotateX(Math.PI / 2), cuteMat(0xe9ac9c), 0, 0.055, 0, 1, 0.75, 1));
  // a pink lid where a rider sits
  body.add(soft(new THREE.CylinderGeometry(0.2, 0.21, 0.02, 40), cuteMat(0xf2b8c0), 0, 0.158, 0));
  // sleepy little eyes on the front, and a blush
  const eyes = [-1, 1].map((side) => {
    const e = bare(soft(round(), new THREE.MeshBasicMaterial({ color: 0x4a3326 }), side * 0.09, 0.105, 0.316, 0.034, 0.044, 0.01));
    e.rotation.set(-0.4, side * 0.28, 0);
    e.add(bare(soft(round(), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.25, 0.3, 0.9, 0.32, 0.26, 0.2)));
    body.add(e);
    const blush = bare(soft(round(), new THREE.MeshBasicMaterial({ color: 0xf2a0b0 }), side * 0.16, 0.078, 0.3, 0.03, 0.017, 0.006));
    blush.rotation.set(-0.3, side * 0.5, 0);
    body.add(blush);
    return e;
  });
  const light = bare(soft(round(), new THREE.MeshBasicMaterial({ color: 0x7cc26b }), 0, 0.17, 0.17, 0.018));
  body.add(light);
  // a bow at the back, for the coquette bedroom
  const bowG = new THREE.Group();
  bowG.position.set(0, 0.17, -0.2);
  for (const s of [-1, 1]) {
    const loop = soft(round(), cuteMat(0xd9809a), s * 0.055, 0.02, 0, 0.06, 0.035, 0.03);
    loop.rotation.z = s * -0.35;
    bowG.add(loop);
  }
  bowG.add(soft(round(), cuteMat(0xc4687f), 0, 0.02, 0.01, 0.025));
  body.add(bowG);
  // two side brushes poking out at the front
  const brushes = [-1, 1].map((side) => {
    const b = new THREE.Group();
    b.position.set(side * 0.24, 0.015, 0.24);
    for (let i = 0; i < 3; i++) {
      const bristle = soft(new THREE.CapsuleGeometry(0.008, 0.1, 3, 6), cuteMat(0x8a5a3c), 0, 0, 0);
      bristle.rotation.set(Math.PI / 2, 0, (i / 3) * Math.PI * 2);
      bristle.position.set(Math.sin((i / 3) * Math.PI * 2) * -0.05, 0, Math.cos((i / 3) * Math.PI * 2) * 0.05);
      b.add(bare(bristle));
    }
    root.add(b);
    return b;
  });
  outline(body, OUTLINE);
  forLevels(root, 1);
  return { root, body, eyes, brushes, light };
}
