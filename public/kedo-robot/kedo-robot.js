/*! kedo-robot.js v1.0.0 | Kedo, the robot presenter | needs three.js (r159 included) and kedo-presenter.js
 *  A procedural humanoid whose screen runs the presenter live. See README.md. */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define(['three', './kedo-presenter'], factory);
  else if (typeof module === 'object' && module.exports) module.exports = factory(require('three'), require('./kedo-presenter.js'));
  else root.KedoRobot = factory(root.THREE, root.KedoPresenter);
}(typeof self !== 'undefined' ? self : this, function (THREE, KedoPresenter) {
/* Kedo, the robot. A procedural humanoid presenter in three.js (r159, classic build).
 * His head is the mark in 3D: a smoothed-square slate head with a glass screen. The screen shows the
 * Kedo presenter engine live (lip-sync, gaze, emotions), and the engine's pose drives his head and body.
 * His face is eyes only, like the logo: his voice lights the eyes, the status dot and his ear rings.
 * Copper only ever means "live": ear rings, neck ring, the status dot and the edge light on his screen.
 */
function createKedoRobotLib(THREE, KP) {
  'use strict';
  var D2R = Math.PI / 180;
  var SHELLS = {
    charcoal: { shell: 0x3A4250, plate: 0x2B323D, rough: 0.36, coat: 0.55, metal: 0.25 },
    cream: { shell: 0xE6DFD2, plate: 0xD8D0C1, rough: 0.34, coat: 0.6, metal: 0 },
    slate: { shell: 0x303845, plate: 0x283039, rough: 0.46, coat: 0.5 }
  };
  var C = { head: 0x262E3A, joint: 0x14181E, hand: 0xE4DDD0, copper: 0xEE9A68 };

  // ---------------------------------------------------------------- geometry
  function squirclePts(w, h, r, s, n) {
    n = n || 12;
    var budget = Math.min(w, h) / 2, p = (1 + s) * r;
    s = Math.min(s, budget / r - 1); p = Math.min(p, budget);
    var arc = 90 * (1 - s), L = Math.sin(arc / 2 * D2R) * r * Math.SQRT2;
    var alpha = (90 - arc) / 2, p3p4 = r * Math.tan(alpha / 2 * D2R), beta = 45 * s;
    var c = p3p4 * Math.cos(beta * D2R), d = c * Math.tan(beta * D2R);
    var b = (p - L - c - d) / 3, a = 2 * b;
    function bez(p0, p1, p2, p3, t) {
      var u = 1 - t;
      return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
    }
    // top-right corner as offsets from the corner point (y down)
    var off = [], i;
    var P0 = [-p, 0], P1 = [-p + a, 0], P2 = [-p + a + b, 0], P3 = [-d - L, d];
    for (i = 0; i < n; i++) off.push(bez(P0, P1, P2, P3, i / n));
    var cx = -r, cy = r, a0 = Math.atan2(P3[1] - cy, P3[0] - cx), Q0 = [-d, d + L], a1 = Math.atan2(Q0[1] - cy, Q0[0] - cx);
    for (i = 0; i < n; i++) { var an = a0 + (a1 - a0) * i / n; off.push([cx + r * Math.cos(an), cy + r * Math.sin(an)]); }
    var Q1 = [0, d + L + c], Q2 = [0, d + L + b + c], Q3 = [0, p];
    for (i = 0; i < n; i++) off.push(bez(Q0, Q1, Q2, Q3, i / n));
    var pts = [];
    var push = function (x, y) { pts.push(new THREE.Vector2(x - w / 2, h / 2 - y)); };
    off.forEach(function (o) { push(w + o[0], o[1]); });            // top right
    off.forEach(function (o) { push(w - o[1], h + o[0]); });        // bottom right
    off.forEach(function (o) { push(-o[0], h - o[1]); });           // bottom left
    off.forEach(function (o) { push(o[1], -o[0]); });               // top left
    return pts;
  }

  function superellipsoid(rx, ry, rz, e1, e2, o) {
    o = o || {};
    var su = o.su || 36, sv = o.sv || 56, pos = [], idx = [], i, j;
    var pw = function (v, e) { return Math.sign(v) * Math.pow(Math.abs(v), e); };
    for (i = 0; i <= su; i++) {
      var u = -Math.PI / 2 + Math.PI * i / su, cu = pw(Math.cos(u), e1), suu = pw(Math.sin(u), e1);
      for (j = 0; j <= sv; j++) {
        var v = -Math.PI + 2 * Math.PI * j / sv;
        var x = rx * cu * pw(Math.cos(v), e2), y = ry * suu, z = rz * cu * pw(Math.sin(v), e2);
        var t = y / ry;
        if (o.taper) x *= 1 + o.taper * t;
        if (o.taperZ) z *= 1 + o.taperZ * t;
        if (o.flatBack && z < 0) z *= o.flatBack;
        if (o.toe && y > 0) y *= 1 - o.toe * Math.max(0, z / rz);
        if (o.pecs && z > 0) { var ax = Math.abs(x) - o.pecs[1], ay = y - o.pecs[2]; z += o.pecs[0] * Math.exp(-(ax * ax) / (2 * o.pecs[3] * o.pecs[3]) - (ay * ay) / (2 * o.pecs[4] * o.pecs[4])) * Math.min(1, z / (rz * 0.5)); }
        pos.push(x, y, z);
      }
    }
    for (i = 0; i < su; i++) for (j = 0; j < sv; j++) {
      var A = i * (sv + 1) + j, B = A + sv + 1;
      idx.push(A, B, A + 1, B, B + 1, A + 1);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    var n = g.attributes.normal;
    for (i = 0; i <= su; i++) { // weld the seam
      var a1 = i * (sv + 1), a2 = a1 + sv;
      var nx = n.getX(a1) + n.getX(a2), ny = n.getY(a1) + n.getY(a2), nz = n.getZ(a1) + n.getZ(a2), l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(a1, nx / l, ny / l, nz / l); n.setXYZ(a2, nx / l, ny / l, nz / l);
    }
    for (j = 0; j <= sv; j++) { n.setXYZ(j, 0, -1, 0); n.setXYZ(su * (sv + 1) + j, 0, 1, 0); }
    return g;
  }

  function limb(r1, r2, len, seg) { // tapered capsule hanging down from y = 0
    var pts = [], n = 12, i, yt = -r1, yb = -len + r2;
    for (i = 0; i <= n; i++) { var t = Math.PI / 2 * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, r2 * Math.sin(t)), yb - r2 * Math.cos(t))); }
    for (i = 0; i <= n; i++) { var t2 = Math.PI / 2 * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(t2)), yt + r1 * Math.sin(t2))); }
    return new THREE.LatheGeometry(pts, seg || 40);
  }

  function roomEnvironment(renderer) {
    var scene = new THREE.Scene(), geo = new THREE.BoxGeometry();
    geo.deleteAttribute('uv');
    var roomMat = new THREE.MeshStandardMaterial({ side: THREE.BackSide }), boxMat = new THREE.MeshStandardMaterial();
    var main = new THREE.PointLight(0xffffff, parseInt(THREE.REVISION, 10) >= 155 ? 900 : 5, 28, 2);
    main.position.set(0.418, 16.199, 0.3); scene.add(main);
    var room = new THREE.Mesh(geo, roomMat); room.position.set(-0.757, 13.219, 0.717); room.scale.set(31.713, 28.305, 28.591); scene.add(room);
    [[-10.906, 2.009, 1.846, -0.195, 2.328, 7.905, 4.651], [-5.607, -0.754, -0.758, 0.994, 1.97, 1.534, 3.955], [6.167, 0.857, 7.803, 0.561, 3.927, 6.285, 3.687],
      [-2.017, 0.018, 6.124, 0.333, 2.002, 4.566, 2.064], [2.291, -0.756, -2.621, -0.286, 1.546, 1.552, 1.496], [-2.193, -0.369, -5.547, 0.516, 3.875, 3.487, 2.986]]
      .forEach(function (b) { var m = new THREE.Mesh(geo, boxMat); m.position.set(b[0], b[1], b[2]); m.rotation.set(0, b[3], 0); m.scale.set(b[4], b[5], b[6]); scene.add(m); });
    [[-16.116, 14.37, 8.208, 0.1, 2.428, 2.739, 50], [-16.109, 18.021, -8.207, 0.1, 2.425, 2.751, 50], [14.904, 12.198, -1.832, 0.15, 4.265, 6.331, 17],
      [-0.462, 8.89, 14.52, 4.38, 5.441, 0.088, 43], [3.235, 11.486, -12.541, 2.5, 2.0, 0.1, 20], [0, 20, 0, 1, 0.1, 1, 100]]
      .forEach(function (l) { var mat = new THREE.MeshBasicMaterial(); mat.color.setScalar(l[6]); var m = new THREE.Mesh(geo, mat); m.position.set(l[0], l[1], l[2]); m.scale.set(l[3], l[4], l[5]); scene.add(m); });
    return scene;
  }

  function markTexture() { // the Kedo mark, for the chest badge
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'); g.scale(2.56, 2.56);
    g.fillStyle = '#262E3A'; g.fill(new Path2D(KP.geometry.headPath));
    g.fillStyle = '#0B0F14'; g.fill(new Path2D(KP.geometry.screenPath));
    g.strokeStyle = '#F4F0E8'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 8.2; g.beginPath(); g.moveTo(34, 38.5); g.lineTo(34, 61.5); g.stroke();
    g.lineWidth = 7.9; g.beginPath(); g.moveTo(66, 38.5); g.lineTo(54.5, 50); g.lineTo(66, 61.5); g.stroke();
    g.fillStyle = '#EE9A68'; g.beginPath(); g.arc(75, 25, 3.2, 0, Math.PI * 2); g.fill();
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  function lathe(profile, seg) { // profile: [[y, r]] top to bottom; smooth body with round caps
    var pts = [], i, top = profile[0], bot = profile[profile.length - 1], n = 9;
    for (i = 0; i <= n; i++) { var t = Math.PI / 2 * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, bot[1] * Math.sin(t)), bot[0] - bot[1] * Math.cos(t))); }
    var curve = new THREE.SplineCurve(profile.slice().reverse().map(function (p) { return new THREE.Vector2(p[1], p[0]); }));
    var body = curve.getPoints(28);
    for (i = 1; i < body.length - 1; i++) pts.push(body[i]);
    for (i = 0; i <= n; i++) { var t2 = Math.PI / 2 * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, top[1] * Math.cos(t2)), top[0] + top[1] * Math.sin(t2))); }
    return new THREE.LatheGeometry(pts, seg || 48);
  }

  // ---------------------------------------------------------------- the robot
  function build(mats, faceTex) {
    var root = new THREE.Group(), J = {};
    function G(parent, x, y, z, name) { var g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); if (name) J[name] = g; return g; }
    function M(geo, mat, parent, x, y, z) { var m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
    var sphere = function (r) { return new THREE.SphereGeometry(r, 40, 28); };

    // pelvis and waist
    var pelvis = G(root, 0, 1.04, 0, 'pelvis');
    M(superellipsoid(0.122, 0.074, 0.092, 0.62, 0.7, { taper: 0.16, taperZ: 0.05 }), mats.shell, pelvis);
    var spine = G(pelvis, 0, 0.058, 0, 'spine');
    M(new THREE.CylinderGeometry(0.086, 0.09, 0.11, 48), mats.joint, spine, 0, 0.05, 0);
    for (var k = 0; k < 3; k++) { var rg = M(new THREE.TorusGeometry(0.09 - k * 0.002, 0.0058, 10, 56), mats.joint2, spine, 0, 0.022 + k * 0.03, 0); rg.rotation.x = Math.PI / 2; }
    // chest: one sculpted shell with a strong V taper
    var chest = G(spine, 0, 0.258, 0, 'chest');
    var CH = { rx: 0.172, ry: 0.182, rz: 0.116, e1: 0.5, e2: 0.58, taper: 0.3, taperZ: 0.1 };
    var cgeo = superellipsoid(CH.rx, CH.ry, CH.rz, CH.e1, CH.e2, { taper: CH.taper, taperZ: CH.taperZ, su: 72, sv: 104, pecs: [0.015, 0.078, 0.062, 0.04, 0.05] });
    var chestMesh = M(cgeo, mats.shell, chest);
    M(superellipsoid(0.122, 0.142, 0.032, 0.4, 0.5, { taper: 0.18 }), mats.plate, chest, 0, 0.01, -0.112);
    var probe = new THREE.Mesh(chestMesh.geometry), rc = new THREE.Raycaster(new THREE.Vector3(0.088, 0.1, 0.6), new THREE.Vector3(0, 0, -1));
    var hit = rc.intersectObject(probe)[0];
    var badge = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.036), mats.badge);
    if (hit) { var nrm = hit.face.normal.clone(); badge.position.copy(hit.point).addScaledVector(nrm, 0.004); badge.lookAt(hit.point.clone().add(nrm)); }
    chest.add(badge);
    // tailoring: a waistcoat cut into the chest shell (V opening, front edge, pointed hem) and two copper buttons
    var rcs = new THREE.Raycaster(), FWD = new THREE.Vector3(0, 0, -1);
    function onSurface(target, x, y) {
      rcs.set(new THREE.Vector3(x, y, 1), FWD);
      return rcs.intersectObject(new THREE.Mesh(target.geometry), false)[0];
    }
    function seam(target, pts, r) {
      var out = [];
      pts.forEach(function (p) { var h = onSurface(target, p[0], p[1]); if (h) out.push(h.point.clone().addScaledVector(h.face.normal, 0.0004)); });
      if (out.length < 2) return null;
      var tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out, false, 'centripetal'), out.length * 10, r || 0.0021, 6, false);
      var m = new THREE.Mesh(tube, mats.seam); m.position.copy(target.position); m.rotation.copy(target.rotation);
      target.parent.add(m); return m;
    }
    [1, -1].forEach(function (s) { seam(chestMesh, [[s * 0.068, 0.168], [s * 0.056, 0.13], [s * 0.038, 0.088], [s * 0.017, 0.048], [0, 0.026]]); });
    seam(chestMesh, [[0, 0.026], [0, -0.03], [0, -0.09], [0, -0.148]]);
    seam(chestMesh, [[-0.112, -0.112], [-0.06, -0.128], [0, -0.148], [0.06, -0.128], [0.112, -0.112]]);
    [-0.028, -0.088].forEach(function (y) {
      var h = onSurface(chestMesh, 0, y); if (!h) return;
      var b = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0036, 28), mats.brass);
      b.position.copy(h.point).addScaledVector(h.face.normal, 0.0016);
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), h.face.normal.clone().normalize());
      b.castShadow = true; chest.add(b);
    });
    // neck and head (the mark, in 3D)
    var neck = G(chest, 0, 0.166, -0.01, 'neck');
    M(new THREE.CylinderGeometry(0.037, 0.042, 0.12, 40), mats.joint, neck, 0, 0.055, 0);
    M(new THREE.CylinderGeometry(0.056, 0.066, 0.052, 56), mats.shell, neck, 0, 0.006, 0);
    var collar = M(new THREE.TorusGeometry(0.047, 0.0055, 12, 64), mats.copper, neck, 0, 0.033, 0); collar.rotation.x = Math.PI / 2;
    var head = G(neck, 0, 0.205, 0.01, 'head');
    var HW = 0.258, bs = 0.017, bt = 0.029, dz = 0.068, inner = HW - 2 * bs;
    var hshape = new THREE.Shape(squirclePts(inner, inner, HW * 0.4 - bs, 0.6, 12));
    var hgeo = new THREE.ExtrudeGeometry(hshape, { depth: dz, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: 12, curveSegments: 1 });
    hgeo.translate(0, 0, -dz / 2); hgeo.computeVertexNormals();
    M(hgeo, mats.head, head);
    M(superellipsoid(0.121, 0.121, 0.096, 0.62, 0.6, { su: 40, sv: 64 }), mats.head, head, 0, 0, -0.034);
    var front = dz / 2 + bt, SW = HW * 0.8;
    var sgeo = new THREE.ShapeGeometry(new THREE.Shape(squirclePts(SW, SW, SW * 0.375, 0.6, 14)));
    var uv = sgeo.attributes.uv, ps = sgeo.attributes.position;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / SW + 0.5, ps.getY(i) / SW + 0.5);
    var screen = new THREE.Mesh(sgeo, mats.face); screen.position.z = front + 0.0006; head.add(screen);
    var glass = new THREE.Mesh(sgeo, mats.glass); glass.position.z = front + 0.0016; head.add(glass);
    // the talking light: copper light from beneath the bottom edge of the screen (head units: x 22-78, y 88-97.2)
    var BU = HW / 100, BH = 84 / (512 / 56), beam = new THREE.Mesh(new THREE.PlaneGeometry(56 * BU, BH * BU), mats.beam);
    beam.position.set(0, -(88 + BH / 2 - 50) * BU, front + 0.0012); beam.renderOrder = 2; head.add(beam);
    [1, -1].forEach(function (s) {
      var pod = G(head, s * (HW / 2 + 0.002), 0.004, -0.01);
      var cyl = M(new THREE.CylinderGeometry(0.034, 0.036, 0.022, 48), mats.joint, pod, s * 0.008, 0, 0); cyl.rotation.z = Math.PI / 2;
      var cap = M(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 40), mats.head, pod, s * 0.0195, 0, 0); cap.rotation.z = Math.PI / 2;
      var ring = M(new THREE.TorusGeometry(0.0265, 0.0034, 12, 56), mats.copper, pod, s * 0.0195, 0, 0); ring.rotation.y = Math.PI / 2;
    });
    // arms: sculpted deltoid caps, tapered limbs, small dark joints
    [1, -1].forEach(function (s) {
      var n = s > 0 ? 'L' : 'R';
      var sh = G(chest, s * 0.206, 0.104, -0.008, 'sh' + n);
      M(sphere(0.047), mats.joint, sh);
      M(superellipsoid(0.066, 0.078, 0.07, 0.55, 0.8, { taper: -0.18 }), mats.shell, sh, s * 0.007, -0.026, 0);
      M(lathe([[-0.052, 0.057], [-0.13, 0.053], [-0.215, 0.046], [-0.272, 0.04]]), mats.shell, sh, 0, 0, 0);
      var el = G(sh, 0, -0.31, 0, 'el' + n);
      M(sphere(0.037), mats.joint, el);
      M(lathe([[-0.024, 0.043], [-0.075, 0.047], [-0.17, 0.038], [-0.232, 0.032]]), mats.shell, el, 0, 0, 0);
      M(new THREE.CylinderGeometry(0.0346, 0.0338, 0.021, 48), mats.cuff, el, 0, -0.239, 0);    // shirt cuff
      var link = M(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 20), mats.brass, el, s * 0.0352, -0.239, 0.004); link.rotation.z = Math.PI / 2;
      var wr = G(el, 0, -0.272, 0, 'wr' + n);
      M(new THREE.CylinderGeometry(0.026, 0.028, 0.032, 32), mats.joint, wr, 0, 0.004, 0);
      var hand = G(wr, 0, -0.016, 0, 'hand' + n);
      var palm = M(superellipsoid(0.045, 0.056, 0.019, 0.45, 0.6), mats.hand, hand, 0, -0.05, 0); palm.rotation.y = Math.PI / 2;
      var back = M(superellipsoid(0.037, 0.04, 0.009, 0.4, 0.5), mats.hand, hand, s * 0.017, -0.045, 0); back.rotation.y = Math.PI / 2;
      J['fingers' + n] = [];
      [-0.029, -0.01, 0.01, 0.029].forEach(function (z, fi) {
        var len = 0.04 - Math.abs(fi - 1.5) * 0.0045;
        var f1 = G(hand, 0, -0.103, z);
        M(lathe([[-0.0102, 0.0104], [-len + 0.009, 0.0097]], 16), mats.hand, f1);
        var f2 = G(f1, 0, -len, 0);
        M(lathe([[-0.009, 0.0095], [-0.025, 0.0083]], 16), mats.hand, f2);
        J['fingers' + n].push([f1, f2]);
      });
      var th = G(hand, -s * 0.006, -0.04, 0.038);
      th.rotation.x = -0.65; th.rotation.z = s * 0.2;
      M(lathe([[-0.01, 0.0116], [-0.029, 0.0104]], 16), mats.hand, th);
      var th2 = G(th, 0, -0.038, 0); M(lathe([[-0.009, 0.0102], [-0.022, 0.0088]], 16), mats.hand, th2);
      J['thumb' + n] = [th, th2];
    });
    // legs
    [1, -1].forEach(function (s) {
      var n = s > 0 ? 'L' : 'R';
      var hip = G(pelvis, s * 0.09, -0.054, 0, 'hip' + n);
      M(sphere(0.054), mats.joint, hip);
      var thigh = M(lathe([[-0.042, 0.086], [-0.15, 0.079], [-0.3, 0.064], [-0.395, 0.055]]), mats.shell, hip, 0, 0, 0);
      seam(thigh, [[0, -0.07], [0, -0.16], [0, -0.26], [0, -0.36], [0, -0.395]], 0.0016);
      var kn = G(hip, 0, -0.448, 0, 'knee' + n);
      M(sphere(0.046), mats.joint, kn);
      M(superellipsoid(0.039, 0.05, 0.021, 0.45, 0.6), mats.plate, kn, 0, 0.006, 0.039);
      var shin = M(lathe([[-0.032, 0.054], [-0.12, 0.064], [-0.275, 0.047], [-0.375, 0.037]]), mats.shell, kn, 0, 0, 0);
      seam(shin, [[0, -0.07], [0, -0.15], [0, -0.25], [0, -0.35], [0, -0.38]], 0.0016);
      var an = G(kn, 0, -0.428, 0, 'ankle' + n);
      M(sphere(0.033), mats.joint, an);
      var ft = G(an, 0, -0.058, 0.044, 'foot' + n);
      M(superellipsoid(0.05, 0.036, 0.134, 0.42, 0.55, { toe: 0.4 }), mats.shoe, ft);   // polished shoes
      M(superellipsoid(0.053, 0.012, 0.138, 0.3, 0.5), mats.joint, ft, 0, -0.031, 0);
    });
    root.updateMatrixWorld(true);
    var bb = new THREE.Box3().setFromObject(root);
    root.position.y = -bb.min.y;
    return { root: root, J: J, screen: screen, height: bb.max.y - bb.min.y };
  }

  // ---------------------------------------------------------------- poses (degrees; R = robot's right, viewer's left)
  var BASE = {
    shR: [-4, 0, -7], shL: [-4, 0, 7], elR: [-14, 0, 0], elL: [-14, 0, 0], wrR: [0, 0, 0], wrL: [0, 0, 0],
    spine: [0, 0, 0], chest: [0, 0, 0], curlR: 22, curlL: 22
  };
  var POSE = {
    listen: { spine: [2, 0, 0], shR: [62, 69, -32], shL: [62, -69, 32], elR: [-74, -15, 0], elL: [-74, 15, 0], curlR: 42, curlL: 42 },  // hands clasped behind his back
    think: { spine: [1, 0, 0], shR: [-70, 52, 31], elR: [-130, -25, 0], curlR: 72, shL: [-25, -76, 0], elL: [-84, -11, 0], curlL: 30 },  // hand to chin, other arm across
    work: { spine: [4, 0, 0], shR: [-28, 0, -10], shL: [-28, 0, 10], elR: [-80, 0, 0], elL: [-80, 0, 0], wrR: [8, 90, 0], wrL: [8, -90, 0], curlR: 30, curlL: 30 },  // palms down at a console
    speak: { shR: [-12, 0, -10], elR: [-54, -18, 0], wrR: [0, -26, 0], curlR: 12, shL: [-5, 0, 8], elL: [-22, 0, 0] },
    wave: { shR: [-30, 0, -26], elR: [-116, 0, 0], wrR: [0, 0, 0], curlR: 4 }
  };
  var JOINTS = ['shR', 'shL', 'elR', 'elL', 'wrR', 'wrL', 'spine', 'chest'];

  function Spring(x, k, z) { this.x = x; this.v = 0; this.t = x; this.k = k; this.c = 2 * z * Math.sqrt(k); }
  Spring.prototype.step = function (dt) { var a = this.k * (this.t - this.x) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; };

  // ---------------------------------------------------------------- create
  function create(canvas, opts) {
    opts = opts || {};
    var sheet = opts.mode === 'sheet';
    var reduced = opts.motion === false || (opts.motion !== true && typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1), 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene();
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envScene = roomEnvironment(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;

    var hemi = new THREE.HemisphereLight(0xE6ECF6, 0x161B24, 0.22); scene.add(hemi);
    var key = new THREE.DirectionalLight(0xFFF1E2, 3.0); key.position.set(-1.7, 2.9, 2.1);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    var sc = key.shadow.camera; sc.left = -1.1; sc.right = 1.1; sc.top = 2.0; sc.bottom = -0.2; sc.near = 0.5; sc.far = 8;
    scene.add(key);
    var rimC = new THREE.DirectionalLight(0xA2B7FF, 4.4); rimC.position.set(2.1, 2.3, -2.2); scene.add(rimC);
    var rimW = new THREE.DirectionalLight(0xEE9A68, 2.8); rimW.position.set(-2.4, 1.6, -1.7); scene.add(rimW);
    var fill = new THREE.DirectionalLight(0xFFFFFF, 0.3); fill.position.set(2.2, 1.3, 2.2); scene.add(fill);
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.34 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // the face: the presenter engine drawing only its screen, used as a live texture
    var faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 512;
    var kedo = KP.create(faceCanvas, { screenOnly: true, pixelRatio: 1, speech: opts.speech !== false, motion: opts.motion, rest: opts.rest !== false, mouth: opts.mouth, brows: opts.brows, beam: opts.beam });
    var faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;

    var S = SHELLS[opts.shell] || SHELLS.charcoal;
    var mats = {
      shell: new THREE.MeshPhysicalMaterial({ color: S.shell, roughness: S.rough, metalness: S.metal, clearcoat: S.coat, clearcoatRoughness: 0.18, envMapIntensity: 0.6 }),
      plate: new THREE.MeshPhysicalMaterial({ color: S.plate, roughness: S.rough + 0.08, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }),
      head: new THREE.MeshPhysicalMaterial({ color: C.head, roughness: 0.42, metalness: 0.1, clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 0.55 }),
      joint: new THREE.MeshStandardMaterial({ color: C.joint, roughness: 0.62, metalness: 0.12, envMapIntensity: 0.7 }),
      joint2: new THREE.MeshStandardMaterial({ color: 0x20262F, roughness: 0.5, metalness: 0.2, envMapIntensity: 0.8 }),
      hand: new THREE.MeshPhysicalMaterial({ color: C.hand, roughness: 0.5, metalness: 0, clearcoat: 0.2, envMapIntensity: 0.55 }),
      copper: new THREE.MeshStandardMaterial({ color: 0x5A3524, emissive: C.copper, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.6 }),
      face: new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.4 }),
      shoe: new THREE.MeshPhysicalMaterial({ color: 0x121418, roughness: 0.42, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.32 }),
      seam: new THREE.MeshStandardMaterial({ color: 0x14181E, roughness: 0.7, metalness: 0.1 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xB8724A, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.1 }),
      cuff: new THREE.MeshPhysicalMaterial({ color: 0xF1ECE2, roughness: 0.55, metalness: 0, clearcoat: 0.1, envMapIntensity: 0.5 }),
      badge: new THREE.MeshStandardMaterial({ map: markTexture(), transparent: true, roughness: 0.35, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 })
    };
    if (opts.shell === 'cream') mats.seam.color.setHex(0x8F887B);
    var beamCanvas = document.createElement('canvas'); beamCanvas.width = 512; beamCanvas.height = 84;
    var beamCtx = beamCanvas.getContext('2d'); beamCtx.fillStyle = '#000'; beamCtx.fillRect(0, 0, 512, 84);
    var bezelPath = new Path2D(KP.geometry.headPath + ' ' + KP.geometry.screenPath), screenPath = new Path2D(KP.geometry.screenPath);
    var beamTex = new THREE.CanvasTexture(beamCanvas); beamTex.colorSpace = THREE.SRGBColorSpace;
    mats.beam = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    var beamOn = false, BSC = 512 / 56;
    function drawBeam(t) {
      var B = kedo.beamShape();
      if (!B && !beamOn) return;
      beamCtx.setTransform(1, 0, 0, 1, 0, 0); beamCtx.fillStyle = '#000'; beamCtx.fillRect(0, 0, 512, 84);
      if (B) { beamCtx.setTransform(BSC, 0, 0, BSC, -22 * BSC, -88 * BSC); KP.beamGlow(beamCtx, B, '#EE9A68', bezelPath, screenPath, BSC * 0.6); }
      beamTex.needsUpdate = true; beamOn = !!B;
    }
    var R = build(mats, faceTex);
    scene.add(R.root);
    var J = R.J;

    var camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
    var FRAMES = { face: { pos: [0, 1.7, 0.95], at: [0, 1.68, 0] }, presenter: { pos: [0, 1.62, 1.86], at: [0, 1.5, 0] }, full: { pos: [0, 1.0, 4.9], at: [0, 0.86, 0] } };
    var cam = { pos: new THREE.Vector3().fromArray(FRAMES[FRAMES[opts.framing] ? opts.framing : 'presenter'].pos), at: new THREE.Vector3().fromArray(FRAMES[FRAMES[opts.framing] ? opts.framing : 'presenter'].at) };
    var camT = { pos: cam.pos.clone(), at: cam.at.clone() };

    function resize() {
      var w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    resize();
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { resize(); if (!running) renderer.render(scene, camera); }) : null;
    if (ro && !sheet) ro.observe(canvas);

    // springs for joints
    var SP = {};
    JOINTS.forEach(function (j) { SP[j] = [0, 1, 2].map(function (a) { return new Spring(BASE[j][a] * D2R, 24, 0.88); }); });
    SP.curlR = new Spring(BASE.curlR * D2R, 30, 0.9); SP.curlL = new Spring(BASE.curlL * D2R, 30, 0.9);
    var turn = new Spring(0, 30, 0.9);
    var W = { listen: new Spring(0, 8, 1), think: new Spring(0, 9, 1), work: new Spring(0, 9, 1), speak: new Spring(0, 10, 1), wave: new Spring(0, 12, 1) };
    var waveUntil = 0, t0 = performance.now(), last = t0, running = !sheet, raf = 0, speakEnv = 0, gesture = 0;

    function wave() { waveUntil = performance.now() + 1900; }
    kedo.on('state', function (e) { if (e.previous === 'rest' && e.state !== 'rest') wave(); });
    kedo.on('word', function () { if (Math.random() < 0.35) gesture = 1; });

    var forced = null; // stills: { listen|think|work|speak|wave: weight }
    function poseTargets(t, dt) {
      var p = kedo.getPose(), st = p.state;
      W.listen.t = st === 'listening' ? 1 : 0;
      W.think.t = st === 'thinking' ? 1 : 0;
      W.work.t = st === 'working' ? 1 : 0;
      speakEnv += ((p.speaking ? 0.55 + Math.min(1, p.open / 8) * 0.45 : 0) - speakEnv) * Math.min(1, dt * 4);
      gesture *= Math.exp(-dt * 1.6);
      W.speak.t = Math.min(1, speakEnv * 0.8 + gesture * 0.35);
      W.wave.t = t < waveUntil ? 1 : 0;
      for (var k in W) W[k].step(dt);
      if (forced) for (var fk in W) { W[fk].x = forced[fk] || 0; W[fk].v = 0; }
      var w = { listen: W.listen.x, think: W.think.x, work: W.work.x, speak: W.speak.x * (1 - W.wave.x), wave: W.wave.x };
      JOINTS.concat(['curlR', 'curlL']).forEach(function (j) {
        var b = BASE[j];
        if (typeof b === 'number') {
          var v = b; for (var n in w) if (POSE[n][j] != null) v += (POSE[n][j] - b) * w[n];
          SP[j].t = v * D2R; return;
        }
        for (var a = 0; a < 3; a++) {
          var val = b[a]; for (var m in w) if (POSE[m][j]) val += (POSE[m][j][a] - b[a]) * w[m];
          SP[j][a].t = val * D2R;
        }
      });
      // the wave itself, and a little life on top
      if (W.wave.x > 0.05) SP.elR[2].t += Math.sin(t / 1000 * 2 * Math.PI * 1.35) * 12 * D2R * W.wave.x;
      if (W.work.x > 0.05) { SP.wrR[0].t += Math.sin(t / 110) * 4 * D2R * W.work.x; SP.wrL[0].t += Math.sin(t / 130 + 1) * 4 * D2R * W.work.x; }
      return p;
    }

    function frame(now) {
      var t = now || performance.now(), dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t;
      kedo.frame(t); faceTex.needsUpdate = true; drawBeam(t);
      var p = poseTargets(t, dt);
      for (var j in SP) { if (Array.isArray(SP[j])) SP[j].forEach(function (s) { s.step(dt); }); else SP[j].step(dt); }
      turn.step(dt);
      var sec = (t - t0) / 1000;
      JOINTS.forEach(function (j) { var o = J[j]; if (o) o.rotation.set(SP[j][0].x, SP[j][1].x, SP[j][2].x); });
      // head and neck follow the face engine
      var ty = p.turn * D2R, tx = p.nod * D2R, tz = -p.tilt * D2R;
      J.neck.rotation.set(tx * 0.35, ty * 0.35, tz * 0.3);
      J.head.rotation.set(tx * 0.75, ty * 0.75, tz * 0.75);
      J.chest.rotation.y = SP.chest[1].x + ty * 0.12;
      // breathing and weight shift
      var br = reduced ? 0 : Math.sin(sec * 2 * Math.PI / 4.4);
      J.chest.position.y = 0.235 + br * 0.0022; J.chest.scale.set(1 + br * 0.004, 1, 1 + br * 0.006);
      var sway = reduced ? 0 : Math.sin(sec * 2 * Math.PI / 7.5);
      J.pelvis.position.x = sway * 0.006; J.pelvis.rotation.z = sway * 0.012;
      J.hipL.rotation.z = -sway * 0.012; J.hipR.rotation.z = -sway * 0.012;
      ['R', 'L'].forEach(function (n) {
        var cu = SP['curl' + n].x;
        J['fingers' + n].forEach(function (f, i) { var s = n === 'L' ? 1 : -1; f[0].rotation.z = -s * cu * (0.8 + i * 0.08); f[1].rotation.z = -s * cu * 1.1; });
      });
      // copper lights: ears and neck ring glow while live
      var live = p.state === 'listening' ? 0.9 + p.voice * 2.6 : p.state === 'speaking' ? 0.45 + Math.min(1, p.open / 10) * 2.0 : p.state === 'thinking' ? 0.55 + 0.45 * Math.sin(t / 160) : p.state === 'working' ? 0.5 + 0.5 * Math.sin(t / 170) : p.state === 'rest' ? 0.25 : 0.32;
      mats.copper.emissiveIntensity += (live - mats.copper.emissiveIntensity) * Math.min(1, dt * 10);
      R.root.rotation.y = turn.x;
      cam.pos.lerp(camT.pos, Math.min(1, dt * 3)); cam.at.lerp(camT.at, Math.min(1, dt * 3));
      camera.position.copy(cam.pos); camera.lookAt(cam.at);
      renderer.render(scene, camera);
    }
    function loop() { if (!running) return; raf = requestAnimationFrame(loop); if (!document.hidden) frame(); }
    if (running) raf = requestAnimationFrame(loop);

    function renderViews(views, o) {
      // stills: several views side by side in one canvas, rendered once.
      // a view is a turn in degrees, or { turn, state, emotion, pose, framing: 'full'|'bust' }
      o = o || {};
      var w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height, vw = w / views.length;
      var keep = { state: kedo.state };
      renderer.setScissorTest(true);
      views.forEach(function (v, i) {
        if (typeof v === 'number') v = { turn: v };
        if (v.state) kedo.setState(v.state === 'rest' ? 'rest' : v.state);
        kedo.clearEmotions(); if (v.emotion) kedo.setEmotion(v.emotion, v.amount || 1);
        kedo.showViseme(v.viseme || null);
        var pose = v.pose || { listening: 'listen', thinking: 'think', working: 'work', speaking: 'speak' }[v.state];
        forced = {}; if (pose) forced[pose] = 1;
        kedo.settle(); kedo.frame(); faceTex.needsUpdate = true; drawBeam(performance.now());
        R.root.rotation.y = (v.turn || 0) * D2R;
        renderer.setViewport(i * vw, 0, vw, h); renderer.setScissor(i * vw, 0, vw, h);
        camera.aspect = vw / h;
        if (v.framing === 'bust') { camera.position.set(0, 1.5, 2.4); camera.lookAt(0, 1.38, 0); }
        else { camera.position.set(0, 1.0, o.distance || 5.0); camera.lookAt(0, 0.9, 0); }
        camera.updateProjectionMatrix();
        poseTargets(performance.now(), 0);
        for (var j in SP) { if (Array.isArray(SP[j])) SP[j].forEach(function (s) { s.x = s.t; s.v = 0; }); else { SP[j].x = SP[j].t; SP[j].v = 0; } }
        JOINTS.forEach(function (j) { var ob = J[j]; if (ob) ob.rotation.set(SP[j][0].x, SP[j][1].x, SP[j][2].x); });
        var p = kedo.getPose(), ty = p.turn * D2R, tx = p.nod * D2R, tz = -p.tilt * D2R;
        J.neck.rotation.set(tx * 0.35, ty * 0.35, tz * 0.3); J.head.rotation.set(tx * 0.75, ty * 0.75, tz * 0.75);
        ['R', 'L'].forEach(function (n) { var cu = SP['curl' + n].x; J['fingers' + n].forEach(function (f, k) { var s = n === 'L' ? 1 : -1; f[0].rotation.z = -s * cu * (0.8 + k * 0.08); f[1].rotation.z = -s * cu * 1.1; }); });
        mats.copper.emissiveIntensity = p.state === 'listening' ? 1.6 : p.state === 'speaking' ? 0.45 + Math.min(1, p.open / 10) * 2.0 : p.state === 'rest' ? 0.25 : 0.6;
        renderer.render(scene, camera);
      });
      renderer.setScissorTest(false);
      forced = null; kedo.showViseme(null); kedo.clearEmotions(); kedo.setState(keep.state); kedo.settle();
      R.root.rotation.y = 0;
    }
    function settle() { // snap every spring to where it is heading (stills, screenshots, reduced motion)
      kedo.settle();
      var now = performance.now();
      poseTargets(now, 0);
      for (var k in W) { W[k].x = W[k].t; W[k].v = 0; }
      poseTargets(now, 0);
      for (var j in SP) { if (Array.isArray(SP[j])) SP[j].forEach(function (s) { s.x = s.t; s.v = 0; }); else { SP[j].x = SP[j].t; SP[j].v = 0; } }
      turn.x = turn.t; turn.v = 0;
      cam.pos.copy(camT.pos); cam.at.copy(camT.at);
      last = now; frame(now);
    }
    function setShell(name) {
      var s = SHELLS[name] || SHELLS.charcoal;
      mats.shell.color.setHex(s.shell); mats.shell.roughness = s.rough; mats.shell.clearcoat = s.coat; mats.shell.metalness = s.metal;
      mats.plate.color.setHex(s.plate);
      mats.seam.color.setHex(name === 'cream' ? 0x8F887B : 0x14181E);
    }
    return {
      kedo: kedo,
      height: R.height,
      wave: wave,
      setShell: setShell,
      setFraming: function (name) { var f = FRAMES[name] || FRAMES.presenter; camT.pos.fromArray(f.pos); camT.at.fromArray(f.at); },
      pointer: function (nx, ny) { // pointer in canvas space, -1..1: Kedo looks at it
        var hp = new THREE.Vector3(); J.head.getWorldPosition(hp); hp.project(camera);
        kedo.follow((nx - hp.x) * 1.4, (ny + hp.y) * 1.4);
      },
      drag: function (dx) { turn.t += dx * 0.008; },
      resetTurn: function () { turn.t = 0; },
      renderViews: renderViews,
      settle: settle,
      rig: J,
      resize: resize,
      frame: frame,
      sleep: function () { running = false; cancelAnimationFrame(raf); },
      start: function () { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } },
      destroy: function () { running = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); kedo.destroy(); renderer.dispose(); pmrem.dispose(); }
    };
  }
  return { create: create, shells: Object.keys(SHELLS), poses: POSE, base: BASE };
}

  return createKedoRobotLib(THREE, KedoPresenter);
}));
