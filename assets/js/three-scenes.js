(() => {
  'use strict';

  if (typeof window.THREE === 'undefined') return;
  const THREE = window.THREE;
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setRenderer = (canvas, alpha = true) => {
    const r = new THREE.WebGLRenderer({ canvas, alpha, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    if ('outputColorSpace' in r && THREE.SRGBColorSpace) r.outputColorSpace = THREE.SRGBColorSpace;
    else if ('outputEncoding' in r && THREE.sRGBEncoding) r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    return r;
  };

  /* Helper: Smooth radial glow sprite texture */
  const makeGlowTexture = (inner, mid, outer) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.32, mid);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  };

  /* Helper: 2048px dotted continent world globe texture */
  const makeEarthTexture = () => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#07090e';
    g.fillRect(0, 0, 1024, 512);

    // Subtle longitude / latitude technical wireframe lines
    g.strokeStyle = 'rgba(198, 166, 106, 0.16)';
    g.lineWidth = 1;
    for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }

    // Stylized landmass silhouettes filled with shimmering gold & cyan network nodes
    const regions = [
      [210, 130, 115, 70], [285, 290, 58, 92], [500, 120, 95, 58],
      [510, 235, 74, 105], [640, 135, 175, 92], [805, 340, 72, 48]
    ];
    for (let i = 0; i < 4800; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const rx = (a - Math.floor(a)) * 1024;
      const b = Math.sin(i * 78.233) * 19341.123;
      const ry = (b - Math.floor(b)) * 512;
      let hit = false;
      for (const [cx, cy, rw, rh] of regions) {
        const dx = (rx - cx) / rw, dy = (ry - cy) / rh;
        const wob = Math.sin(rx * 0.04) * 0.25 + Math.cos(ry * 0.05) * 0.25;
        if (dx * dx + dy * dy < 0.92 + wob) { hit = true; break; }
      }
      if (!hit && i % 5 !== 0) continue;
      g.fillStyle = hit ? (i % 13 === 0 ? '#00b4ff' : (i % 3 === 0 ? '#ffe7aa' : '#c6a66a')) : 'rgba(198,166,106,0.22)';
      const sz = hit ? (i % 9 === 0 ? 2.8 : 1.7) : 1.0;
      g.beginPath(); g.arc(rx, ry, sz, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  };

  /* Helper: High-Res 4K-Crisp XAB Coin Face (Albedo + Bump) showing X & crisp XAB wordmark below */
  const makeCoinTextures = (variant = 'xab') => {
    const size = 2048;
    const col = document.createElement('canvas'); col.width = size; col.height = size;
    const bmp = document.createElement('canvas'); bmp.width = size; bmp.height = size;
    const gc = col.getContext('2d');
    const gb = bmp.getContext('2d');
    const cx = size / 2, cy = size / 2;

    // Rich brushed metallic gold radial surface
    const gRad = gc.createRadialGradient(cx * 0.85, cy * 0.78, 60, cx, cy, 980);
    gRad.addColorStop(0, '#fff0be');
    gRad.addColorStop(0.28, '#e3be6d');
    gRad.addColorStop(0.68, '#b98b3c');
    gRad.addColorStop(1, '#75531a');
    gc.fillStyle = gRad; gc.fillRect(0, 0, size, size);

    gb.fillStyle = '#707070'; gb.fillRect(0, 0, size, size);

    // Subtle matte sandblasted field ring inside rim
    gc.strokeStyle = 'rgba(255, 240, 190, 0.35)';
    gc.lineWidth = 6;
    for (const r of [910, 745, 725]) {
      gc.beginPath(); gc.arc(cx, cy, r, 0, Math.PI * 2); gc.stroke();
      gb.strokeStyle = r === 910 ? '#ffffff' : '#d5d5d5';
      gb.lineWidth = r === 910 ? 34 : 18;
      gb.beginPath(); gb.arc(cx, cy, r, 0, Math.PI * 2); gb.stroke();
    }

    // Fine PCB circuitry lines in inner coin field
    gc.strokeStyle = 'rgba(92, 62, 16, 0.28)';
    gb.strokeStyle = '#4f4f4f';
    gc.lineWidth = 4; gb.lineWidth = 4;
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const r1 = 560, r2 = 705;
      gc.beginPath(); gc.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      gc.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2); gc.stroke();
      gb.beginPath(); gb.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      gb.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2); gb.stroke();
    }

    // Curved arc text helper
    const drawArcText = (txt, radius, startAng, dir = 1, font = '700 84px Montserrat, sans-serif') => {
      [gc, gb].forEach((ctx, idx) => {
        ctx.save();
        ctx.font = font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = idx === 0 ? '#3a2709' : '#efefef';
        ctx.shadowColor = idx === 0 ? 'rgba(255,244,200,0.65)' : '#ffffff';
        ctx.shadowOffsetY = idx === 0 ? 3 : 0;
        const step = dir > 0 ? 0.135 : -0.135;
        const mid = (txt.length - 1) / 2;
        for (let i = 0; i < txt.length; i++) {
          const a = startAng + (i - mid) * step;
          ctx.save();
          ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
          ctx.rotate(a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2));
          ctx.fillText(txt[i], 0, 0);
          ctx.restore();
        }
        ctx.restore();
      });
    };

    if (variant === 'xrp') {
      drawArcText('XRP ECOSYSTEM', 825, -Math.PI / 2, 1, '700 72px Montserrat, sans-serif');
      drawArcText('GLOBAL LIQUIDITY', 825, Math.PI / 2, -1, '600 62px Montserrat, sans-serif');
    } else {
      drawArcText('XAB COIN', 825, -Math.PI / 2, 1, '700 88px Montserrat, sans-serif');
      drawArcText('XAB · DIGITAL · VALUE', 825, Math.PI / 2, -1, '700 66px Montserrat, sans-serif');
    }

    // Center high-relief sculpted 'X' emblem
    const drawXLogo = (ctx, isBump) => {
      ctx.save();
      ctx.translate(cx, cy - (variant === 'xab' ? 58 : 0));
      const gr = ctx.createLinearGradient(-220, -220, 220, 220);
      if (!isBump) {
        gr.addColorStop(0, '#fff7cf'); gr.addColorStop(0.5, '#e8c474'); gr.addColorStop(1, '#8c631c');
      }
      ctx.fillStyle = isBump ? '#ffffff' : gr;
      ctx.strokeStyle = isBump ? '#b0b0b0' : '#4a3109';
      ctx.lineWidth = 10;

      if (variant === 'xrp') {
        // Sleek twin curved XRP ribbons
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-270, s * -235);
          ctx.bezierCurveTo(-110, s * -55, 110, s * -55, 270, s * -235);
          ctx.lineTo(335, s * -175);
          ctx.bezierCurveTo(130, s * 10, -130, s * 10, -335, s * -175);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      } else {
        // Chiseled Luxury X Emblem
        const pts = [
          [-260, -250], [-145, -250], [0, -70], [145, -250], [260, -250],
          [75, 0], [260, 250], [145, 250], [0, 70], [-145, 250], [-260, 250], [-75, 0]
        ];
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        ctx.shadowColor = isBump ? '#ffffff' : 'rgba(30,18,4,0.65)';
        ctx.shadowBlur = isBump ? 18 : 26;
        ctx.shadowOffsetY = isBump ? 0 : 12;
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      if (variant === 'xab') {
        // Prominent XAB embossed cleanly beneath the X emblem just like requested ("same neechay XAB show ho")
        ctx.save();
        ctx.font = '800 132px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isBump ? '#ffffff' : '#ffe8a3';
        ctx.strokeStyle = isBump ? '#a0a0a0' : '#4a3109';
        ctx.lineWidth = 6;
        ctx.shadowColor = isBump ? '#ffffff' : 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 14;
        ctx.fillText('XAB', cx, cy + 315);
        ctx.strokeText('XAB', cx, cy + 315);
        ctx.restore();
      }
    };

    drawXLogo(gc, false);
    drawXLogo(gb, true);

    const map = new THREE.CanvasTexture(col);
    const bumpMap = new THREE.CanvasTexture(bmp);
    map.anisotropy = 8; bumpMap.anisotropy = 8;
    return { map, bumpMap };
  };

  /* Build solid 3D Beveled Gold Coin Group with upright CircleGeometry faces & milled rim grooves */
  const build3DCoinGroup = (variant = 'xab') => {
    const group = new THREE.Group();
    const { map, bumpMap } = makeCoinTextures(variant);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe6be6a, metalness: 0.72, roughness: 0.24, emissive: 0x3b2706, emissiveIntensity: 0.35
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map, bumpMap, bumpScale: 0.04,
      emissive: 0xffdf8e, emissiveMap: map, emissiveIntensity: 0.48,
      metalness: 0.38, roughness: 0.26
    });

    // Solid metallic coin cylinder body (edge & backing)
    const coinCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.42, 0.15, 96, 1),
      rimMat
    );
    coinCyl.rotation.x = Math.PI / 2;
    group.add(coinCyl);

    // Upright crisp textured disc plates front & back (zero rotated-UV artifacts)
    const discGeo = new THREE.CircleGeometry(1.38, 96);
    const frontDisc = new THREE.Mesh(discGeo, faceMat);
    frontDisc.position.z = 0.08;
    const backDisc = new THREE.Mesh(discGeo, faceMat);
    backDisc.position.z = -0.08;
    backDisc.rotation.y = Math.PI;
    group.add(frontDisc, backDisc);

    // Milled fluted coin edge notches around perimeter for unmistakable 3D craftsmanship
    const notchMat = new THREE.MeshStandardMaterial({ color: 0xffe49c, metalness: 0.85, roughness: 0.2, emissive: 0x452d08, emissiveIntensity: 0.3 });
    const notchGeo = new THREE.BoxGeometry(0.018, 0.018, 0.175);
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const m = new THREE.Mesh(notchGeo, notchMat);
      m.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
      m.rotation.z = a;
      group.add(m);
    }

    // Outer stepped gold bezel collar both front and back
    for (const z of [0.075, -0.075]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.39, 0.032, 16, 96),
        notchMat
      );
      ring.position.z = z;
      group.add(ring);
    }
    return group;
  };

  /* ========================================================================
     1. HOME HERO 3D UNIVERSE (#hero3d + Interactive 3D Robot Parallax)
     ======================================================================== */
  function initHeroUniverse() {
    const stage = document.getElementById('heroStage');
    const canvas = document.getElementById('hero3d');
    if (!stage || !canvas) return;

    const renderer = setRenderer(canvas, true);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, stage.clientWidth / Math.max(stage.clientHeight, 1), 0.1, 60);
    camera.position.set(0, 0, 7.6);

    scene.add(new THREE.HemisphereLight(0xfff4d6, 0x161b26, 1.65));
    const key = new THREE.DirectionalLight(0xfff0cc, 3.0); key.position.set(3.5, 4, 6); scene.add(key);
    const rim = new THREE.PointLight(0x00b4ff, 3.4, 24); rim.position.set(0.8, 0.5, 2.8); scene.add(rim);
    const goldRim = new THREE.PointLight(0xffe098, 4.4, 26); goldRim.position.set(3.2, 1.5, 5.2); scene.add(goldRim);

    // 1) Rotating 3D Golden Dotted Earth Sphere (positioned right/rear)
    const earthGroup = new THREE.Group();
    earthGroup.position.set(2.55, -0.15, -2.5);
    const earthTex = makeEarthTexture();
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 64, 48),
      new THREE.MeshStandardMaterial({
        map: earthTex, emissive: 0xd9a84e, emissiveMap: earthTex, emissiveIntensity: 1.05,
        metalness: 0.45, roughness: 0.65
      })
    );
    earthGroup.add(earth);

    // 3D Orbital Latitude Ring + Cyber Node around Earth
    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.78, 0.012, 12, 128),
      new THREE.MeshBasicMaterial({ color: 0xc6a66a, transparent: true, opacity: 0.5 })
    );
    orbitRing.rotation.set(Math.PI * 0.36, 0.25, 0);
    earthGroup.add(orbitRing);

    const earthHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(229,203,148,0.42)', 'rgba(198,166,106,0.14)', 'rgba(11,12,16,0)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    earthHalo.scale.set(7.2, 7.2, 1);
    earthGroup.add(earthHalo);
    scene.add(earthGroup);

    // 2) True 3D Spinning Gold XRP Coin in Upper-Right Sky
    const xrpCoin = build3DCoinGroup('xrp');
    xrpCoin.scale.setScalar(0.76);
    xrpCoin.position.set(3.25, 1.15, 0.35);
    scene.add(xrpCoin);

    const coinGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(255,220,130,0.58)', 'rgba(198,166,106,0.18)', 'rgba(11,12,16,0)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coinGlow.scale.set(4.5, 4.5, 1);
    coinGlow.position.set(3.25, 1.15, -0.3);
    scene.add(coinGlow);

    // 3) 3D Holographic Orbital Rings around the Robot Plane
    const holoGroup = new THREE.Group();
    holoGroup.position.set(1.65, -0.2, 0.25);
    const ringCyan = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.014, 12, 96, Math.PI * 1.45),
      new THREE.MeshBasicMaterial({ color: 0x00b4ff, transparent: true, opacity: 0.65 })
    );
    ringCyan.rotation.set(Math.PI * 0.44, -0.32, 0.4);
    const ringGold = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.01, 12, 96, Math.PI * 1.1),
      new THREE.MeshBasicMaterial({ color: 0xe5cb94, transparent: true, opacity: 0.48 })
    );
    ringGold.rotation.set(Math.PI * 0.56, 0.42, -0.5);
    holoGroup.add(ringCyan, ringGold);
    scene.add(holoGroup);

    // 4) Ambient 3D Particles
    const PCOUNT = 220;
    const pPos = new Float32Array(PCOUNT * 3);
    for (let i = 0; i < PCOUNT; i++) {
      pPos[i * 3] = (Math.random() - 0.3) * 11;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pPos[i * 3 + 2] = -3.5 + Math.random() * 4.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xe5cb94, size: 0.045, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    const robotEl = stage.querySelector('.hero-robot-3d');
    const brianEl = stage.querySelector('.hero-brian-fg');

    const resize = () => {
      const w = stage.clientWidth, h = Math.max(stage.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    window.addEventListener('resize', resize);

    let mx = 0, my = 0, curX = 0, curY = 0;
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    stage.addEventListener('pointerleave', () => { mx = 0; my = 0; });

    const clock = new THREE.Clock();
    const animate = () => {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      curX += (mx - curX) * 0.05;
      curY += (my - curY) * 0.05;

      if (!REDUCED) {
        earth.rotation.y = t * 0.07 + curX * 0.28;
        earth.rotation.x = 0.14 - curY * 0.12;
        orbitRing.rotation.z = t * 0.18;

        xrpCoin.rotation.y = Math.sin(t * 0.75) * 0.36 - 0.14 + curX * 0.38;
        xrpCoin.rotation.x = Math.sin(t * 0.55) * 0.10 + curY * 0.15;
        xrpCoin.position.y = 1.15 + Math.sin(t * 1.1) * 0.08;
        coinGlow.position.y = xrpCoin.position.y;

        ringCyan.rotation.z += 0.008;
        ringGold.rotation.z -= 0.005;
        holoGroup.rotation.y = Math.sin(t * 0.4) * 0.18 + curX * 0.25;
        particles.rotation.y = t * 0.025 + curX * 0.06;

        camera.position.x = curX * 0.22;
        camera.position.y = -curY * 0.14;
        camera.lookAt(0, 0, 0);

        if (robotEl) {
          const ry = -6 + curX * 11 + Math.sin(t * 0.85) * 4.5;
          const rx = -curY * 5.5 + Math.cos(t * 0.65) * 1.8;
          const ty = Math.sin(t * 1.1) * 8;
          robotEl.style.transform = `perspective(1200px) translate3d(${curX * 14}px, ${ty}px, 36px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
        }
        if (brianEl) {
          brianEl.style.transform = `perspective(1200px) translate3d(${curX * -9}px, 0, 48px)`;
        }
      }
      renderer.render(scene, camera);
    };
    animate();
  }

  /* ========================================================================
     2. GLOBAL EMPIRE DREAM TEAM — FULL 3D SUNRISE, EARTH, WAVING FLAG (#empire3d)
     ======================================================================== */
  function initEmpire3D() {
    document.querySelectorAll('.empire-banner').forEach(section => {
      const canvas = section.querySelector('.empire-3d-canvas');
      if (!canvas) return;
      const xOff = section.classList.contains('banner-hero') ? 1.15 : 0;
      const renderer = setRenderer(canvas, false);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b0c10);

      const camera = new THREE.PerspectiveCamera(45, section.clientWidth / Math.max(section.clientHeight, 1), 0.1, 60);
      camera.position.set(0, 0.15, 7.2);

      scene.add(new THREE.HemisphereLight(0xffd699, 0x120d08, 1.65));
      const sunLight = new THREE.PointLight(0xffbe55, 5.4, 34);
      sunLight.position.set(-2.6, 0.35, -1.2);
      scene.add(sunLight);
      const fillLight = new THREE.DirectionalLight(0xffe6b3, 1.8);
      fillLight.position.set(-1.5, 2.5, 4);
      scene.add(fillLight);

      // 0) Rich Volumetric Golden Sunrise Sky Horizon Backdrop behind Mountains & Earth
      const skyC = document.createElement('canvas'); skyC.width = 512; skyC.height = 512;
      const sg = skyC.getContext('2d');
      const sGrad = sg.createLinearGradient(0, 0, 0, 512);
      sGrad.addColorStop(0, '#090b10');
      sGrad.addColorStop(0.32, '#1d140c');
      sGrad.addColorStop(0.62, '#693911');
      sGrad.addColorStop(0.84, '#c7771f');
      sGrad.addColorStop(1, '#261408');
      sg.fillStyle = sGrad; sg.fillRect(0, 0, 512, 512);
      const sSun = sg.createRadialGradient(170, 340, 12, 170, 340, 290);
      sSun.addColorStop(0, 'rgba(255,244,185,0.75)');
      sSun.addColorStop(0.42, 'rgba(235,148,48,0.34)');
      sSun.addColorStop(1, 'rgba(11,12,16,0)');
      sg.fillStyle = sSun; sg.fillRect(0, 0, 512, 512);
      const skyPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 11),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), depthWrite: false })
      );
      skyPlane.position.set(0, 0, -5.2);
      scene.add(skyPlane);

      // 1) Rotating 3D Golden Dotted Earth behind left-center horizon (aligned cleanly in center spacer)
      const earthTex = makeEarthTexture();
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(2.75, 64, 48),
        new THREE.MeshStandardMaterial({
          map: earthTex, emissive: 0xe3a440, emissiveMap: earthTex, emissiveIntensity: 1.35,
          metalness: 0.35, roughness: 0.62
        })
      );
      earth.position.set(-2.05 + xOff, -0.45, -3.4);
      scene.add(earth);

      // 2) Glowing 3D Rising Sun + Volumetric Sunrise Corona + God-Ray Beams
      const sunGroup = new THREE.Group();
      sunGroup.position.set(-2.65 + xOff, -0.18, -2.5);
      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
      );
      sunGroup.add(sunDisc);
      const sunCorona = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowTexture('rgba(255,235,165,0.92)', 'rgba(229,145,40,0.42)', 'rgba(11,12,16,0)'),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sunCorona.scale.set(9.5, 6.2, 1);
      sunGroup.add(sunCorona);

      // Volumetric golden light shafts
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffc66d, transparent: true, opacity: 0.08,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
      });
      const beams = [];
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.55 + (i % 2) * 0.25, 8.5), beamMat);
        b.position.z = -0.2;
        b.rotation.z = -0.6 + i * 0.24;
        sunGroup.add(b);
        beams.push(b);
      }
      scene.add(sunGroup);

      // 3) Live 3D Waving Flag featuring Official GLOBAL EMPIRE Dream Team Crest (matching updated CEO poster)
      const flagCanvas = document.createElement('canvas');
      flagCanvas.width = 1024; flagCanvas.height = 640;
      const fg = flagCanvas.getContext('2d');
      const drawFlagBase = (crestImg) => {
        fg.fillStyle = '#0e1015'; fg.fillRect(0, 0, 1024, 640);
        const rad = fg.createRadialGradient(512, 300, 40, 512, 300, 420);
        rad.addColorStop(0, 'rgba(229, 203, 148, 0.16)');
        rad.addColorStop(1, 'rgba(11, 12, 16, 0)');
        fg.fillStyle = rad; fg.fillRect(0, 0, 1024, 640);
        fg.strokeStyle = 'rgba(198,166,106,0.08)'; fg.lineWidth = 2;
        for (let y = 0; y < 640; y += 8) { fg.beginPath(); fg.moveTo(0, y); fg.lineTo(1024, y); fg.stroke(); }
        if (crestImg) {
          const h = 460;
          const w = h * (crestImg.width / crestImg.height);
          fg.drawImage(crestImg, 512 - w / 2, 90, w, h);
        } else {
          fg.fillStyle = '#e5cb94';
          fg.font = '700 84px "Playfair Display", serif'; fg.textAlign = 'center';
          fg.fillText('GLOBAL EMPIRE', 512, 290);
          fg.font = 'italic 68px "Great Vibes", cursive'; fg.fillStyle = '#5bb8ff';
          fg.fillText('Dream Team', 512, 375);
        }
        fg.strokeStyle = 'rgba(229,203,148,0.68)'; fg.lineWidth = 10; fg.strokeRect(18, 18, 988, 604);
      };
      drawFlagBase(null);
      const flagTex = new THREE.CanvasTexture(flagCanvas);
      flagTex.anisotropy = 8;
      const crestLoader = new Image();
      crestLoader.onload = () => { drawFlagBase(crestLoader); flagTex.needsUpdate = true; };
      crestLoader.src = 'assets/images/global-empire-logo.png';

      const flagGroup = new THREE.Group();
      // Match leader's raised hand in BOTH index.html (-4%) and team.html (+10%)
      flagGroup.position.set(xOff ? 0.92 : -0.34, 0.22, 0.45);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.028, 2.38, 16),
        new THREE.MeshStandardMaterial({ color: 0xe5cb94, metalness: 0.9, roughness: 0.2 })
      );
      pole.position.set(0, 1.05, 0);
      flagGroup.add(pole);
      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xfff0be, metalness: 0.95, roughness: 0.15 })
      );
      finial.position.set(0, 2.26, 0);
      flagGroup.add(finial);

      const FW = 2.05, FH = 1.25;
      const flagGeo = new THREE.PlaneGeometry(FW, FH, 36, 22);
      const basePos = flagGeo.attributes.position.array.slice();
      const flagMat = new THREE.MeshStandardMaterial({
        map: flagTex, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide
      });
      const flagMesh = new THREE.Mesh(flagGeo, flagMat);
      flagMesh.position.set(FW / 2, 1.56, 0);
      flagGroup.add(flagMesh);
      scene.add(flagGroup);

      // 4) Rising 3D Golden Dust Embers
      const EC = 180;
      const ePos = new Float32Array(EC * 3);
      for (let i = 0; i < EC; i++) {
        ePos[i * 3] = (Math.random() - 0.5) * 14;
        ePos[i * 3 + 1] = (Math.random() - 0.5) * 5;
        ePos[i * 3 + 2] = -2 + Math.random() * 3.5;
      }
      const eGeo = new THREE.BufferGeometry();
      eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
      const embers = new THREE.Points(
        eGeo,
        new THREE.PointsMaterial({ color: 0xffd782, size: 0.055, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
      );
      scene.add(embers);

      const silLayer = section.querySelector('.empire-silhouettes-layer');

      const resize = () => {
        const w = section.clientWidth, h = Math.max(section.clientHeight, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resize();
      window.addEventListener('resize', resize);

      let mx = 0, my = 0, curX = 0, curY = 0;
      section.addEventListener('pointermove', e => {
        const r = section.getBoundingClientRect();
        mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        my = ((e.clientY - r.top) / r.height - 0.5) * 2;
      });
      section.addEventListener('pointerleave', () => { mx = 0; my = 0; });

      const clock = new THREE.Clock();
      const animate = () => {
        requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        curX += (mx - curX) * 0.05;
        curY += (my - curY) * 0.05;

        if (!REDUCED) {
          earth.rotation.y = t * 0.045 + curX * 0.16;
          beams.forEach((b, i) => { b.material.opacity = 0.06 + Math.sin(t * 0.8 + i) * 0.03; });

          // Live 3D cloth wave across the XAB CLUB flag (pinned seamlessly along hoist edge)
          const pos = flagGeo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const bx = basePos[i * 3];
            const by = basePos[i * 3 + 1];
            const u = (bx + FW / 2) / FW; // 0 at flagpole, 1 at flying edge
            const w1 = Math.sin(u * 5.8 - t * 3.8 + by * 1.4) * 0.24 * Math.pow(u, 1.05);
            const w2 = Math.cos(u * 9.5 - t * 5.2 - by * 2.1) * 0.07 * u;
            pos.setZ(i, w1 + w2);
            pos.setY(i, by + Math.sin(u * 3.2 - t * 2.6) * 0.06 * u - 0.04 * u * u);
          }
          pos.needsUpdate = true;
          flagGeo.computeVertexNormals();

          // Float golden sparks slowly upward
          const ep = eGeo.attributes.position;
          for (let i = 0; i < EC; i++) {
            let y = ep.getY(i) + 0.006;
            if (y > 2.6) y = -2.4;
            ep.setY(i, y);
          }
          ep.needsUpdate = true;

          camera.position.x = curX * 0.34;
          camera.position.y = 0.15 - curY * 0.22;
          camera.lookAt(0, 0.1, 0);

          if (silLayer) {
            silLayer.style.transform = `perspective(1100px) translate3d(${curX * -14}px, ${curY * -6}px, 24px)`;
          }
        }
        renderer.render(scene, camera);
      };
      animate();
    });
  }

  /* ========================================================================
     3. XAB MASTERCARD — 4K INTERACTIVE 3D ROTATING METALLIC CARD (.card3d)
     ======================================================================== */
  function makeCardFaces() {
    const W = 2048, H = 1280;
    const makeFront = () => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      // Carbon brushed obsidian plate
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#161922'); bg.addColorStop(0.5, '#0b0c10'); bg.addColorStop(1, '#181c26');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);

      // Subtle diamond geometric network lines
      g.strokeStyle = 'rgba(218, 178, 102, 0.11)'; g.lineWidth = 2;
      for (let i = -W; i < W * 2; i += 96) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i - H * 0.7, H); g.stroke();
        g.beginPath(); g.moveTo(i, H); g.lineTo(i - H * 0.7, 0); g.stroke();
      }

      // Prismatic holographic gold-cyan wave ribbon (right curve)
      const holo = g.createLinearGradient(960, H, W * 0.92, 60);
      holo.addColorStop(0, 'rgba(198,166,106,0.9)');
      holo.addColorStop(0.3, 'rgba(0,180,255,0.75)');
      holo.addColorStop(0.55, 'rgba(255,220,120,0.9)');
      holo.addColorStop(0.8, 'rgba(120,245,205,0.7)');
      holo.addColorStop(1, 'rgba(229,203,148,0.9)');
      g.strokeStyle = holo; g.lineWidth = 42;
      g.beginPath();
      g.moveTo(860, H); g.bezierCurveTo(1180, 740, 1460, 260, W, 110); g.stroke();

      // Gold metallic border line
      g.strokeStyle = '#d4b26b'; g.lineWidth = 8; g.strokeRect(18, 18, W - 36, H - 36);

      // XAB CLUB Shield & Crown Lockup (Top Left)
      g.save();
      g.fillStyle = '#e5cb94';
      g.font = '700 132px "Playfair Display", Georgia, serif';
      g.fillText('XAB', 320, 235);
      g.font = '600 44px Montserrat, sans-serif';
      g.fillStyle = '#c6a66a';
      g.fillText('C  L  U  B', 326, 295);
      // Crown Shield icon on far left
      g.strokeStyle = '#e5cb94'; g.lineWidth = 10;
      g.strokeRect(145, 130, 135, 155);
      g.font = '700 92px Montserrat, sans-serif'; g.fillStyle = '#f7e5b4'; g.fillText('X', 180, 240);
      g.restore();

      // Gold EMV Chip (Right Mid)
      const chX = 1585, chY = 470, chW = 200, chH = 152;
      const cg = g.createLinearGradient(chX, chY, chX + chW, chY + chH);
      cg.addColorStop(0, '#fff2c2'); cg.addColorStop(0.5, '#d1a34b'); cg.addColorStop(1, '#8c6622');
      g.fillStyle = cg;
      g.beginPath(); g.roundRect(chX, chY, chW, chH, 24); g.fill();
      g.strokeStyle = '#4a320b'; g.lineWidth = 5;
      g.strokeRect(chX + 55, chY + 25, 90, 102);
      g.beginPath(); g.moveTo(chX, chY + 76); g.lineTo(chX + 55, chY + 76);
      g.moveTo(chX + 145, chY + 76); g.lineTo(chX + chW, chY + 76); g.stroke();

      // Embossed Gold Card Digits & Executive Name
      g.save();
      g.fillStyle = '#f4d99b';
      g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowOffsetY = 5; g.shadowBlur = 8;
      g.font = '600 84px "Montserrat", monospace';
      g.fillText('5412  7512  3412  3456', 145, 690);
      g.font = '600 32px Montserrat, sans-serif';
      g.fillStyle = '#c6a66a';
      g.fillText('VALID THRU', 148, 815);
      g.font = '600 48px Montserrat, sans-serif';
      g.fillStyle = '#f7e5b4';
      g.fillText('12/28', 380, 822);
      g.font = '600 46px Montserrat, sans-serif';
      g.letterSpacing = '6px';
      g.fillText('BRIAN CROMLEY · WORLD ELITE', 148, 1045);
      g.restore();

      // World Elite Mastercard Signature Intersecting Gold Circles
      g.save();
      g.fillStyle = 'rgba(214, 168, 78, 0.9)';
      g.beginPath(); g.arc(1635, 915, 94, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(244, 214, 140, 0.84)';
      g.beginPath(); g.arc(1748, 915, 94, 0, Math.PI * 2); g.fill();
      g.font = '600 50px Inter, sans-serif'; g.fillStyle = '#f7f4ee'; g.textAlign = 'center';
      g.fillText('mastercard.', 1692, 1068);
      g.font = '500 28px Montserrat, sans-serif'; g.fillStyle = '#c6a66a';
      g.fillText('WORLD ELITE', 1692, 1118);
      g.restore();

      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
    };

    const makeBack = () => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#0d0f15'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#c6a66a'; g.lineWidth = 8; g.strokeRect(18, 18, W - 36, H - 36);
      // Glossy magnetic stripe
      g.fillStyle = '#040507'; g.fillRect(18, 140, W - 36, 210);
      g.fillStyle = 'rgba(235, 229, 221, 0.88)'; g.fillRect(140, 440, 1280, 145);
      g.fillStyle = '#0b0c10'; g.font = 'italic 64px "Great Vibes", Georgia, serif';
      g.fillText('Brian Cromley — The Golden Rockstar', 210, 535);
      g.fillStyle = '#e5cb94'; g.font = '700 72px "Playfair Display", serif';
      g.fillText('XAB CLUB · GLOBAL EMPIRE', 145, 960);
      g.fillStyle = '#a6aab5'; g.font = '500 32px Inter, sans-serif';
      g.fillText('Verify live regional availability, fee schedule & cardholder terms at xabclub.com', 145, 1040);
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
    };

    return { front: makeFront(), back: makeBack() };
  }

  function initCards3D() {
    document.querySelectorAll('.card3d-stage').forEach(wrap => {
      const canvas = wrap.querySelector('canvas');
      if (!canvas) return;
      const renderer = setRenderer(canvas, true);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, wrap.clientWidth / Math.max(wrap.clientHeight, 1), 0.1, 30);
      camera.position.set(0, 0.1, 5.2);

      scene.add(new THREE.HemisphereLight(0xfff4d6, 0x1e222e, 1.9));
      const p1 = new THREE.DirectionalLight(0xfff5db, 2.6); p1.position.set(1.5, 2.2, 6); scene.add(p1);
      const p2 = new THREE.PointLight(0x00b4ff, 2.2, 16); p2.position.set(-3, -1.5, 3); scene.add(p2);
      const p3 = new THREE.PointLight(0xffe098, 2.8, 18); p3.position.set(-2.5, 2.5, 4); scene.add(p3);

      // Build extruded metallic bevelled rounded card + Crisp Front/Back Plates
      const cw = 3.17, ch = 2.0, cr = 0.16;
      const shape = new THREE.Shape();
      shape.moveTo(-cw / 2 + cr, -ch / 2);
      shape.lineTo(cw / 2 - cr, -ch / 2);
      shape.quadraticCurveTo(cw / 2, -ch / 2, cw / 2, -ch / 2 + cr);
      shape.lineTo(cw / 2, ch / 2 - cr);
      shape.quadraticCurveTo(cw / 2, ch / 2, cw / 2 - cr, ch / 2);
      shape.lineTo(-cw / 2 + cr, ch / 2);
      shape.quadraticCurveTo(-cw / 2, ch / 2, -cw / 2, ch / 2 - cr);
      shape.lineTo(-cw / 2, -ch / 2 + cr);
      shape.quadraticCurveTo(-cw / 2, -ch / 2, -cw / 2 + cr, -ch / 2);

      const coreGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
      coreGeo.center();
      const goldEdgeMat = new THREE.MeshStandardMaterial({ color: 0xe5cb94, metalness: 0.94, roughness: 0.22 });
      const cardGroup = new THREE.Group();
      const coreMesh = new THREE.Mesh(coreGeo, goldEdgeMat);
      cardGroup.add(coreMesh);

      const { front, back } = makeCardFaces();
      const plateGeo = new THREE.ShapeGeometry(shape);
      // Normalize UVs cleanly 0..1 across ShapeGeometry for crisp alignment
      const uvs = plateGeo.attributes.uv;
      const pos = plateGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        uvs.setXY(i, (pos.getX(i) + cw / 2) / cw, (pos.getY(i) + ch / 2) / ch);
      }

      const fMesh = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({
        map: front, emissive: 0xffffff, emissiveMap: front, emissiveIntensity: 0.44, metalness: 0.34, roughness: 0.32
      }));
      fMesh.position.z = 0.036;
      const bMesh = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({
        map: back, emissive: 0xffffff, emissiveMap: back, emissiveIntensity: 0.42, metalness: 0.34, roughness: 0.32
      }));
      bMesh.position.z = -0.036;
      bMesh.rotation.y = Math.PI;
      cardGroup.add(fMesh, bMesh);
      scene.add(cardGroup);

      // Subtle under-card floor shadow / reflection glow
      const glowFloor = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowTexture('rgba(218,178,102,0.34)', 'rgba(198,166,106,0.1)', 'rgba(11,12,16,0)'),
        transparent: true, blending: THREE.AdditiveBlending
      }));
      glowFloor.position.set(0, -1.25, -0.5);
      glowFloor.scale.set(4.5, 0.9, 1);
      scene.add(glowFloor);

      let hovered = false, activeSpin = 0, mx = 0, my = 0, drag = false, lastX = 0, rotY = -0.22;
      const spinBtn = wrap.querySelector('[data-spin-3d]');
      if (spinBtn) spinBtn.addEventListener('click', e => { e.stopPropagation(); activeSpin += Math.PI * 2; });

      wrap.addEventListener('pointerenter', () => { hovered = true; });
      wrap.addEventListener('pointerleave', () => { hovered = false; drag = false; mx = 0; my = 0; });
      wrap.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; });
      window.addEventListener('pointerup', () => { drag = false; });
      wrap.addEventListener('pointermove', e => {
        const r = wrap.getBoundingClientRect();
        mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        my = ((e.clientY - r.top) / r.height - 0.5) * 2;
        if (drag) { rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; }
      });

      const resize = () => {
        const w = wrap.clientWidth, h = Math.max(wrap.clientHeight, 1);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resize(); window.addEventListener('resize', resize);

      const clock = new THREE.Clock();
      const animate = () => {
        requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        if (!REDUCED) {
          if (activeSpin > 0.01) {
            const step = activeSpin * 0.08;
            rotY += step; activeSpin -= step;
          } else if (hovered && !drag) {
            rotY += 0.018; // Smooth active turntable spin on hover just as requested!
          }
          const targetY = hovered ? rotY : (rotY * 0.96 + Math.sin(t * 0.85) * 0.36);
          if (!hovered) rotY += (Math.sin(t * 0.85) * 0.36 - rotY) * 0.03;

          cardGroup.rotation.y += (targetY - cardGroup.rotation.y) * 0.12;
          const tx = hovered ? -my * 0.28 : Math.sin(t * 0.65) * 0.08;
          cardGroup.rotation.x += (tx - cardGroup.rotation.x) * 0.1;
          cardGroup.position.y = Math.sin(t * 1.4) * 0.055;
          p1.position.x = 2.2 + Math.sin(t * 1.1) * 1.8;
        }
        renderer.render(scene, camera);
      };
      animate();
    });
  }

  /* ========================================================================
     4. XAB COIN — 4K INTERACTIVE 3D ROTATING MINTED GOLD COIN (.coin3d)
     ======================================================================== */
  function initCoins3D() {
    document.querySelectorAll('.coin3d-stage').forEach(wrap => {
      const canvas = wrap.querySelector('canvas');
      if (!canvas) return;
      const renderer = setRenderer(canvas, true);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, wrap.clientWidth / Math.max(wrap.clientHeight, 1), 0.1, 30);
      camera.position.set(0, 0.05, 4.9);

      scene.add(new THREE.HemisphereLight(0xfff6dc, 0x0a2540, 2.0));
      const key = new THREE.PointLight(0xfff5d4, 4.6, 22); key.position.set(2.2, 2.4, 5.6); scene.add(key);
      const fill = new THREE.PointLight(0xffe092, 3.6, 20); fill.position.set(-2.2, 1.4, 5.2); scene.add(fill);
      const rimBlue = new THREE.PointLight(0x00b4ff, 2.8, 14); rimBlue.position.set(1.2, -1.9, 1.6); scene.add(rimBlue);

      const coin = build3DCoinGroup('xab');
      coin.scale.setScalar(0.82);
      coin.position.y = 0.08;
      scene.add(coin);

      // Glossy Mirror Plinth Glow directly beneath the 4K coin matching studio look
      const floorWarm = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowTexture('rgba(235,190,95,0.62)', 'rgba(198,166,106,0.16)', 'rgba(11,12,16,0)'),
        transparent: true, blending: THREE.AdditiveBlending
      }));
      floorWarm.position.set(-0.22, -1.42, 0);
      floorWarm.scale.set(2.8, 0.55, 1);
      scene.add(floorWarm);

      const floorBlue = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowTexture('rgba(0,180,255,0.45)', 'rgba(0,180,255,0.10)', 'rgba(11,12,16,0)'),
        transparent: true, blending: THREE.AdditiveBlending
      }));
      floorBlue.position.set(0.42, -1.42, 0);
      floorBlue.scale.set(2.4, 0.45, 1);
      scene.add(floorBlue);

      let hovered = false, drag = false, lastX = 0, spinVel = 0.011;
      wrap.addEventListener('pointerenter', () => { hovered = true; });
      wrap.addEventListener('pointerleave', () => { hovered = false; drag = false; });
      wrap.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; });
      window.addEventListener('pointerup', () => { drag = false; });
      wrap.addEventListener('pointermove', e => {
        if (drag) {
          coin.rotation.y += (e.clientX - lastX) * 0.016;
          lastX = e.clientX;
        }
      });

      const resize = () => {
        const w = wrap.clientWidth, h = Math.max(wrap.clientHeight, 1);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resize(); window.addEventListener('resize', resize);

      const clock = new THREE.Clock();
      let autoPhase = 0;
      const animate = () => {
        requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        if (!REDUCED) {
          if (hovered && !drag) {
            coin.rotation.y += 0.025;
          } else if (!drag) {
            // Showcase upright sculpted gold face gently oscillating +/- 34 deg so X & XAB stay crisp & readable
            autoPhase += 0.016;
            const targetRot = Math.sin(autoPhase) * 0.56;
            coin.rotation.y += (targetRot - coin.rotation.y) * 0.05;
          }
          coin.rotation.x = Math.sin(t * 0.9) * 0.07;
          coin.position.y = 0.1 + Math.sin(t * 1.3) * 0.04;
          key.position.x = 1.8 + Math.cos(t * 1.1) * 1.4;
        }
        renderer.render(scene, camera);
      };
      animate();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      initHeroUniverse();
      initEmpire3D();
      initCards3D();
      initCoins3D();
    } catch (err) {
      console.warn('3D scene fallback active:', err);
    }
  });
})();
