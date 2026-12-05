import * as T from '../vendor/three.module.min.js';

const CYCLE = 16;
const TAU = Math.PI * 2;
const ease = (value, start, end) => T.MathUtils.smoothstep(value, start, end);

export function createCaseManagement() {
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-6, 6, 3.375, -3.375, .1, 50);
    camera.position.set(7, 8.7, 14);
    camera.lookAt(0, 1.08, 0);
    scene.add(new T.HemisphereLight(0xe0f6ff, 0x5980b5, 2.15));
    const key = new T.DirectionalLight(0xfff3e9, 2.4);
    key.position.set(-5, 8, 6);
    scene.add(key);

    const matte = color => new T.MeshStandardMaterial({ color, roughness: .79 });
    const light = color => new T.MeshBasicMaterial({ color });
    const navy = matte(0x132745);
    const slate = matte(0x37577c);
    const blue = matte(0x276fd1);
    const ice = matte(0xbad9f3);
    const white = matte(0xecf7ff);
    const cyan = light(0x38dcff);
    const aqua = light(0x135b88);
    const mint = light(0x67ffc0);
    const glass = new T.MeshBasicMaterial({
        color: 0x24daff, opacity: .15, transparent: true, depthWrite: false
    });
    const cube = new T.BoxGeometry();
    const ball = new T.SphereGeometry(1, 12, 8);
    const drum = new T.CylinderGeometry(1, 1, 1, 12);
    const ring = new T.TorusGeometry(1, .033, 5, 24);
    const batches = new Map();
    const transform = new T.Object3D();

    function fixed(material, x, y, z, w, h, d, angle = 0) {
        if (!batches.has(material)) batches.set(material, []);
        transform.position.set(x, y, z);
        transform.scale.set(w, h, d);
        transform.rotation.set(0, angle, 0);
        transform.updateMatrix();
        batches.get(material).push(transform.matrix.clone());
    }

    function piece(parent, material, x, y, z, w, h, d, geometry = cube) {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(w, h, d);
        parent.add(mesh);
        return mesh;
    }

    function pivot(parent, x, y, z) {
        const group = new T.Group();
        group.position.set(x, y, z);
        parent.add(group);
        return group;
    }

    // Raised floor, open walls, cable routes and soft contact shading.
    fixed(navy, 0, -.34, 0, 9.15, .48, 4.6);
    fixed(blue, 0, -.12, 0, 9.23, .065, 4.69);
    fixed(slate, 0, -.05, 0, 9.1, .12, 4.56);
    for (let line = -4; line <= 4; line++) fixed(navy, line, .013, 0, .016, .008, 4.5);
    for (let line = -2; line <= 2; line++) fixed(navy, 0, .014, line, 9.02, .008, .016);
    fixed(navy, 0, 1.2, -2.17, 9.05, 2.4, .18);
    fixed(blue, 0, 2.41, -2.17, 9.12, .09, .22);
    fixed(aqua, 0, 1.52, -2.065, 8.8, .035, .013);
    for (const x of [-4.31, -2.75, -.92, .92, 2.75, 4.31]) {
        fixed(slate, x, 1.16, -2.056, .038, 2.25, .035);
    }
    fixed(cyan, -.7, -.24, 2.31, 2.54, .033, .026);
    for (let index = 0; index < 4; index++) {
        fixed(mint, 3.22 + index * .25, -.24, 2.31, .14, .033, .026);
    }
    const shade = new T.MeshBasicMaterial({ color: 0x10243d, opacity: .24, transparent: true, depthWrite: false });
    for (const [x, z, width, depth] of [[-.66, .9, 2.16, .67], [3.38, -.76, .93, .74], [-3.55, .9, .75, .60]]) {
        piece(scene, shade, x, .024, z, width, .006, depth, drum);
    }

    // Raised intake supports a stack of incoming paper.
    fixed(navy, -3.58, .43, .80, 1.05, .84, .97);
    fixed(blue, -3.58, .86, .80, 1.35, .16, 1.25);
    fixed(ice, -3.58, .96, .80, 1.19, .07, 1.07);
    fixed(cyan, -3.58, .76, 1.30, .38, .04, .028);
    for (let index = 0; index < 3; index++) {
        fixed(index % 2 ? white : ice, -3.6 + index * .045, 1.018 + index * .039, .71, .72, .031, .5, index * .09);
    }

    // Desk with an inset reader, keyboard and two monitoring displays.
    fixed(navy, -1.85, .50, 1.00, .45, .98, .86);
    fixed(slate, .78, .49, .98, .31, .96, .82);
    fixed(ice, -.58, 1.05, .93, 3.24, .17, 1.50);
    fixed(blue, -.58, .96, 1.68, 3.24, .10, .045);
    fixed(navy, -.62, 1.15, 1.04, 1.14, .065, .72);
    fixed(aqua, -.62, 1.185, 1.04, .97, .012, .61);
    fixed(cyan, -.62, 1.19, 1.37, .92, .014, .028);
    fixed(slate, .39, 1.158, 1.29, .58, .046, .30, .11);
    for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 7; column++) {
            fixed(ice, .17 + column * .072, 1.184, 1.20 + row * .079, .052, .012, .052);
        }
    }

    function monitor(x, y, z, width, height) {
        fixed(navy, x, y, z, width + .13, height + .14, .16);
        fixed(aqua, x, y, z + .087, width, height, .022);
        fixed(cyan, x - width * .19, y + height * .37, z + .103, width * .48, .032, .014);
        fixed(slate, x, y - height * .5 - .12, z, .09, .3, .12);
        fixed(slate, x, y - height * .5 - .25, z + .03, .4, .055, .32);
    }
    monitor(-1.69, 1.96, .13, 1.15, .95);
    monitor(.92, 1.91, .02, 1.28, .89);
    for (let i = 0; i < 4; i++) {
        fixed(ice, .83 - i * .02, 2.06 - i * .13, .123, .72 - i * .042, .025, .013);
        fixed(mint, 1.41, 2.06 - i * .13, .123, .075, .048, .013);
    }
    const bars = Array.from({ length: 5 }, (_, i) => piece(scene, i === 3 ? mint : cyan, -2.07 + i * .187, 1.7, .234, .10, .1, .018));

    // The robot's head and arms move at independent pivots.
    const robot = pivot(scene, -.46, 0, -.59);
    robot.rotation.y = .09;
    fixed(navy, -.46, .25, -.59, 1.38, .44, 1.05);
    fixed(blue, -.46, .49, -.59, 1.33, .08, 1.00);
    piece(robot, white, 0, 1.04, 0, .40, .88, .31, drum);
    piece(robot, blue, 0, 1.08, .29, .46, .29, .14);
    piece(robot, mint, 0, 1.10, .373, .14, .09, .019);
    piece(robot, slate, 0, 1.48, 0, .16, .22, .16, drum);
    const head = pivot(robot, 0, 1.81, 0);
    piece(head, white, 0, .11, 0, .59, .44, .40, ball);
    piece(head, navy, 0, .10, .274, .425, .254, .20, ball);
    const eyes = [];
    for (const sign of [-1, 1]) {
        piece(head, blue, sign * .52, .10, 0, .13, .18, .18, ball);
        eyes.push(piece(head, cyan, sign * .16, .128, .451, .076, .081, .045, ball));
    }
    piece(head, slate, 0, .58, -.06, .025, .19, .025);
    piece(head, mint, 0, .69, -.06, .073, .073, .073, ball);
    const arms = [-1, 1].map(sign => {
        const shoulder = pivot(robot, sign * .4, 1.35, .035);
        shoulder.rotation.z = sign * .22;
        piece(shoulder, slate, 0, 0, 0, .15, .15, .15, ball);
        piece(shoulder, ice, 0, -.17, 0, .105, .31, .11, drum);
        const elbow = pivot(shoulder, 0, -.33, 0);
        piece(elbow, blue, 0, -.02, 0, .109, .108, .109, ball);
        piece(elbow, white, 0, -.16, 0, .09, .26, .091, drum);
        piece(elbow, slate, 0, -.32, 0, .11, .085, .112, ball);
        return { shoulder, elbow };
    });

    // Archive rack with visible file trays and a receiving slot.
    fixed(navy, 3.30, 1.31, -.76, 1.77, 2.58, 1.07);
    fixed(blue, 3.3, 2.63, -.75, 1.92, .14, 1.18);
    fixed(ice, 2.48, 1.28, -.17, .13, 2.52, .12);
    fixed(ice, 4.12, 1.28, -.17, .13, 2.52, .12);
    for (let unit = 0; unit < 5; unit++) {
        const y = .30 + unit * .415;
        fixed(unit % 2 ? slate : blue, 3.30, y, -.20, 1.42, .32, .19);
        fixed(navy, 3.22, y, -.092, .73, .085, .024);
        for (let file = 0; file < 4; file++) {
            fixed(file % 2 ? white : ice, 2.94 + file * .16, y, -.072, .105, .065, .017);
        }
        fixed(unit < 2 ? mint : cyan, 3.89, y, -.073, .11, .045, .024);
    }
    fixed(navy, 3.25, 2.28, -.173, 1.27, .29, .22);
    fixed(cyan, 3.25, 2.45, -.049, 1.23, .033, .037);
    const archiveLight = piece(scene, mint, 3.96, 2.28, -.034, .12, .081, .045);

    for (const [material, matrices] of batches) {
        const mesh = new T.InstancedMesh(cube, material, matrices.length);
        matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        scene.add(mesh);
    }

    const caseFile = pivot(scene, -3.58, 1.13, .73);
    piece(caseFile, white, 0, 0, 0, .79, .047, .53);
    piece(caseFile, blue, -.245, .029, -.13, .17, .012, .11);
    for (let index = 0; index < 3; index++) {
        piece(caseFile, slate, .015 - index * .035, .031, -.025 + index * .10, .54 - index * .065, .009, .025);
    }
    const hood = pivot(scene, -.62, 1.46, 1.04);
    const halo = piece(hood, cyan, 0, 0, 0, .57, .39, .55, ring);
    halo.rotation.x = -Math.PI / 2;
    const scan = piece(hood, glass, 0, -.10, 0, .85, .51, .026);
    const sweep = piece(hood, cyan, 0, -.286, 0, .84, .032, .030);
    const check = pivot(scene, -.59, 1.91, 1.08);
    check.rotation.y = .36;
    piece(check, mint, -.12, -.06, .025, .26, .095, .055).rotation.z = -.78;
    piece(check, mint, .10, .03, .025, .52, .095, .055).rotation.z = .84;
    const packet = piece(scene, cyan, 0, 0, 0, .09, .09, .09, ball);

    function update(elapsed, effects) {
        const t = elapsed % CYCLE;
        const incoming = ease(t, .6, 3.25);
        const outgoing = ease(t, 10.4, 13.8);
        const stow = ease(t, 13.35, 14.15);
        caseFile.visible = t < 14.15;
        caseFile.position.set(
            T.MathUtils.lerp(T.MathUtils.lerp(-3.58, -.62, incoming), 3.25, outgoing),
            T.MathUtils.lerp(T.MathUtils.lerp(1.069, 1.235, incoming), 2.27, outgoing) +
                .52 * Math.sin(incoming * Math.PI) + .82 * Math.sin(outgoing * Math.PI),
            T.MathUtils.lerp(T.MathUtils.lerp(.73, 1.04, incoming), .43 - stow * .45, outgoing)
        );
        caseFile.rotation.set(.13 * Math.sin(incoming * TAU) - .15 * Math.sin(outgoing * TAU), .18 * (1 - incoming) - .48 * Math.sin(outgoing * Math.PI), 0);

        const attending = ease(t, 2.05, 3.75) * (1 - ease(t, 8.9, 11));
        const gesture = attending * (.78 + .22 * Math.sin(t * TAU / 2));
        head.rotation.x = .045 * Math.sin(t * TAU / 4) + .35 * attending;
        head.rotation.y = -.22 * (1 - ease(t, 2, 4)) * ease(t, .3, 1.6) + .3 * Math.sin(outgoing * Math.PI);
        const blink = Math.pow(Math.max(0, Math.cos((t + 1) * TAU / 4)), 36);
        for (const eye of eyes) eye.scale.y = .081 * (1 - .86 * blink);
        arms[0].shoulder.rotation.x = -.39 - .38 * gesture;
        arms[1].shoulder.rotation.x = -.43 - .67 * gesture;
        arms[0].elbow.rotation.x = -.69 - .29 * attending;
        arms[1].elbow.rotation.x = -.52 - .46 * attending;

        const scanned = ease(t, 4.45, 8.05);
        const scanning = scanned > 0 && scanned < 1;
        hood.visible = scanning;
        halo.visible = effects;
        scan.position.z = sweep.position.z = .30 - .60 * scanned;
        halo.rotation.z = elapsed * .5;
        const results = ease(t, 5.25, 8.30) * (1 - ease(t, 13.85, 15.65));
        bars.forEach((bar, index) => {
            const height = .078 + (.11 + (index * 3 % 5) * .103) * results;
            bar.scale.y = height;
            bar.position.y = 1.59 + height / 2;
        });
        const confirm = ease(t, 8.18, 8.6) * (1 - ease(t, 10.3, 10.85));
        check.visible = confirm > 0;
        check.scale.setScalar(confirm * 1.2);
        archiveLight.scale.x = .12 + .10 * ease(t, 13.4, 13.75) * (1 - ease(t, 14.7, 15.8));
        packet.visible = effects && outgoing > 0 && outgoing < 1;
        packet.position.copy(caseFile.position);
        packet.position.y += .26;
    }

    function resize(aspect) {
        const halfHeight = Math.max(3.32, 5.76 / aspect);
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.left = -halfHeight * aspect;
        camera.right = halfHeight * aspect;
        camera.updateProjectionMatrix();
    }

    function dispose() {
        for (const geometry of [cube, ball, drum, ring]) geometry.dispose();
        for (const material of [navy, slate, blue, ice, white, cyan, aqua, mint, glass, shade]) material.dispose();
        scene.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
        scene.clear();
    }

    return { scene, camera, resize, update, dispose };
}
