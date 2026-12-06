// Anime Cel-Shaded 3D Combat VFX + Screen-Space Floating Damage Numbers & Enemy HP Bars

const THREE = window.THREE;

function createStarburstTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;

  // 8-point sharp anime impact starburst
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? s * 0.47 : s * 0.13;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, s * 0.47);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.42, 'rgba(255, 232, 238, 0.96)');
  grad.addColorStop(0.75, 'rgba(255, 42, 70, 0.85)');
  grad.addColorStop(1.0, 'rgba(255, 20, 50, 0.0)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVfxManager(scene, overlayEl) {
  const vfxGroup = new THREE.Group();
  vfxGroup.name = 'CombatVFX';
  scene.add(vfxGroup);

  const starTex = createStarburstTexture();
  const ringGeo = new THREE.RingGeometry(0.18, 0.23, 32);
  const starGeo = new THREE.PlaneGeometry(0.56, 0.56);
  const sparkGeo = new THREE.BoxGeometry(0.036, 0.036, 0.24);
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  const slashGeo = new THREE.RingGeometry(0.36, 0.48, 28, 1, -Math.PI * 0.42, Math.PI * 0.84);

  const activeEffects = [];
  const floatingTexts = [];
  const hpElements = new Map();
  const _proj = new THREE.Vector3();

  function spawnHitBurst(worldPos, step = 1, possessed = true) {
    const heavy = step >= 4;
    const accentHex = possessed ? 0xff2845 : 0x7ee2ae;

    // 1. Expanding cel shockwave ring (crisp & sleek, never blinds 1P camera!)
    const ringMat = new THREE.MeshBasicMaterial({
      color: heavy ? 0xff3654 : 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.90,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(worldPos);
    vfxGroup.add(ring);
    activeEffects.push({
      mesh: ring,
      kind: 'ring',
      age: 0,
      life: heavy ? 0.30 : 0.20,
      startScale: heavy ? 0.55 : 0.38,
      endScale: heavy ? 2.45 : 1.55,
      billboard: true,
    });

    // 2. Crisp anime starburst flash (compact & sharp so fist + enemy remain clear!)
    const starMat = new THREE.MeshBasicMaterial({
      map: starTex,
      color: heavy ? 0xff98aa : (possessed ? 0xffc6d0 : 0xc8ffea),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      toneMapped: false,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.copy(worldPos);
    vfxGroup.add(star);
    activeEffects.push({
      mesh: star,
      kind: 'star',
      age: 0,
      life: heavy ? 0.20 : 0.14,
      startScale: heavy ? 0.85 : 0.55,
      endScale: heavy ? 1.55 : 1.05,
      rotZ: Math.random() * Math.PI,
      billboard: true,
    });

    // 3. Flying anime spark streaks
    const count = heavy ? 16 : 9;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffffff : accentHex,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
        toneMapped: false,
      });
      const spark = new THREE.Mesh(sparkGeo, mat);
      spark.position.copy(worldPos);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2.0,
        (Math.random() - 0.2) * 1.8 + (heavy ? 0.9 : 0),
        (Math.random() - 0.5) * 2.0
      ).normalize();
      const speed = (heavy ? 6.5 : 4.2) + Math.random() * 4.5;
      spark.lookAt(worldPos.clone().add(dir));
      vfxGroup.add(spark);
      activeEffects.push({
        mesh: spark,
        kind: 'spark',
        vel: dir.multiplyScalar(speed),
        age: 0,
        life: (heavy ? 0.36 : 0.24) + Math.random() * 0.1,
      });
    }

    // 4. Uppercut vertical crescent energy wave
    if (heavy) {
      const slashMat = new THREE.MeshBasicMaterial({
        color: possessed ? 0xff2b47 : 0x7ee2ae,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        toneMapped: false,
      });
      const slash = new THREE.Mesh(slashGeo, slashMat);
      slash.position.copy(worldPos);
      slash.rotation.y = Math.random() * Math.PI;
      vfxGroup.add(slash);
      activeEffects.push({
        mesh: slash,
        kind: 'slash',
        age: 0,
        life: 0.30,
        startScale: 0.65,
        endScale: 1.85,
        billboard: false,
      });
    }
  }

  function spawnDashStreak(worldPos, yaw, possessed = true) {
    const color = possessed ? 0xff2b47 : 0x7ee2ae;
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? color : 0xffffff,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      });
      const s = new THREE.Mesh(sparkGeo, mat);
      s.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.65,
        0.35 + Math.random() * 0.95,
        worldPos.z + (Math.random() - 0.5) * 0.65
      );
      const back = new THREE.Vector3(-Math.sin(yaw), 0.12, -Math.cos(yaw)).normalize();
      s.lookAt(s.position.clone().add(back));
      s.scale.set(0.8, 0.8, 2.2);
      vfxGroup.add(s);
      activeEffects.push({
        mesh: s,
        kind: 'spark',
        vel: back.multiplyScalar(3.2 + Math.random() * 2.2),
        age: 0,
        life: 0.24,
      });
    }
  }

  function spawnDefeatBurst(worldPos) {
    // Big crimson-gold detonation ring + shattering mech shards
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd15c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(worldPos);
    vfxGroup.add(ring);
    activeEffects.push({
      mesh: ring,
      kind: 'ring',
      age: 0,
      life: 0.44,
      startScale: 0.8,
      endScale: 5.2,
      billboard: true,
    });

    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xff3b58 : (i % 3 === 1 ? 0x3b3e5c : 0xffd86b),
        transparent: true,
        opacity: 1.0,
        toneMapped: false,
      });
      const shard = new THREE.Mesh(shardGeo, mat);
      shard.position.copy(worldPos);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2.0,
        0.4 + Math.random() * 1.4,
        (Math.random() - 0.5) * 2.0
      ).normalize();
      vfxGroup.add(shard);
      activeEffects.push({
        mesh: shard,
        kind: 'shard',
        vel: dir.multiplyScalar(3.5 + Math.random() * 4.5),
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        age: 0,
        life: 0.65 + Math.random() * 0.25,
      });
    }
  }

  function spawnDamageNumber(worldPos, damage, moveLabel = '', isHeavy = false, isKO = false) {
    if (!overlayEl) return;
    const el = document.createElement('div');
    el.className = 'float-dmg' + (isKO ? ' ko' : isHeavy ? ' heavy' : '');
    const tag = isKO ? 'K.O.!' : moveLabel;
    el.innerHTML = `<span class="dmg-val">${isKO ? 'K.O.!' : damage}</span>${tag ? `<span class="dmg-tag">${tag}</span>` : ''}`;
    overlayEl.appendChild(el);

    floatingTexts.push({
      el,
      worldPos: worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.32, 0.22, (Math.random() - 0.5) * 0.22)),
      age: 0,
      life: isKO ? 1.15 : isHeavy ? 0.95 : 0.78,
      driftY: isHeavy || isKO ? 0.85 : 0.62,
      driftX: (Math.random() - 0.5) * 26,
    });
  }

  function syncEnemyHpBars(enemies, camera, viewW, viewH, hideAll = false) {
    if (!overlayEl) return;
    const seen = new Set();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      seen.add(e.id);
      let entry = hpElements.get(e.id);

      if (!e.alive || hideAll) {
        if (entry) entry.wrap.style.display = 'none';
        continue;
      }

      if (!entry) {
        const wrap = document.createElement('div');
        wrap.className = 'enemy-hp-wrap';
        wrap.innerHTML = `
          <div class="enemy-hp-label"><span>${e.name}</span><span class="hp-num">${e.hp}</span></div>
          <div class="enemy-hp-track">
            <div class="enemy-hp-lag" style="width:100%"></div>
            <div class="enemy-hp-fill" style="width:100%"></div>
          </div>
        `;
        overlayEl.appendChild(wrap);
        entry = {
          wrap,
          numEl: wrap.querySelector('.hp-num'),
          fillEl: wrap.querySelector('.enemy-hp-fill'),
          lagEl: wrap.querySelector('.enemy-hp-lag'),
        };
        hpElements.set(e.id, entry);
      }

      _proj.set(e.pos.x, 1.88 + e.launchY, e.pos.z);
      _proj.project(camera);

      if (_proj.z > 1.0 || _proj.z < -1.0) {
        entry.wrap.style.display = 'none';
        continue;
      }

      const sx = (_proj.x * 0.5 + 0.5) * viewW;
      const sy = (-_proj.y * 0.5 + 0.5) * viewH;
      if (sx < -80 || sx > viewW + 80 || sy < -40 || sy > viewH + 40) {
        entry.wrap.style.display = 'none';
        continue;
      }

      const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
      entry.wrap.style.display = 'block';
      entry.wrap.style.left = `${sx.toFixed(1)}px`;
      entry.wrap.style.top = `${sy.toFixed(1)}px`;
      entry.wrap.classList.toggle('telegraph', e.aiState === 'telegraph' || e.aiState === 'lunge');
      entry.numEl.textContent = String(Math.ceil(e.hp));
      entry.fillEl.style.width = `${pct.toFixed(1)}%`;
      entry.lagEl.style.width = `${pct.toFixed(1)}%`;
    }

    for (const [id, entry] of hpElements.entries()) {
      if (!seen.has(id)) {
        entry.wrap.remove();
        hpElements.delete(id);
      }
    }
  }

  function update(dt, camera, viewW, viewH, enemies, hideBars = false) {
    // Update 3D VFX
    for (let i = activeEffects.length - 1; i >= 0; i--) {
      const fx = activeEffects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.life);

      if (fx.age >= fx.life) {
        vfxGroup.remove(fx.mesh);
        if (fx.mesh.material) fx.mesh.material.dispose();
        activeEffects.splice(i, 1);
        continue;
      }

      if (fx.billboard) {
        fx.mesh.quaternion.copy(camera.quaternion);
        if (fx.rotZ !== undefined) fx.mesh.rotateZ(fx.rotZ + t * 0.9);
      }

      if (fx.kind === 'ring' || fx.kind === 'star' || fx.kind === 'slash') {
        const ease = 1 - Math.pow(1 - t, 3);
        const s = fx.startScale + (fx.endScale - fx.startScale) * ease;
        fx.mesh.scale.setScalar(s);
        fx.mesh.material.opacity = Math.max(0, 1 - t * t);
        if (fx.kind === 'slash') {
          fx.mesh.position.y += dt * 2.2;
        }
      } else if (fx.kind === 'spark') {
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.vel.multiplyScalar(Math.exp(-dt * 6.5));
        fx.mesh.material.opacity = Math.max(0, 1 - t);
      } else if (fx.kind === 'shard') {
        fx.vel.y -= 13.5 * dt;
        fx.mesh.position.addScaledVector(fx.vel, dt);
        if (fx.mesh.position.y < 0.08) {
          fx.mesh.position.y = 0.08;
          fx.vel.y = Math.abs(fx.vel.y) * 0.3;
          fx.vel.x *= 0.6;
          fx.vel.z *= 0.6;
        }
        fx.mesh.rotation.x += fx.rotVel.x * dt;
        fx.mesh.rotation.y += fx.rotVel.y * dt;
        fx.mesh.rotation.z += fx.rotVel.z * dt;
        fx.mesh.scale.setScalar(Math.max(0.01, 1 - t * 0.7));
        fx.mesh.material.opacity = Math.max(0, 1 - t * t);
      }
    }

    // Update Floating Damage Numbers
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.life) {
        ft.el.remove();
        floatingTexts.splice(i, 1);
        continue;
      }

      const t = ft.age / ft.life;
      _proj.copy(ft.worldPos);
      _proj.y += ft.driftY * (1 - Math.pow(1 - t, 2));
      _proj.project(camera);

      if (_proj.z > 1.0 || _proj.z < -1.0) {
        ft.el.style.opacity = '0';
        continue;
      }

      const sx = (_proj.x * 0.5 + 0.5) * viewW + ft.driftX * t;
      const sy = (-_proj.y * 0.5 + 0.5) * viewH;
      const pop = t < 0.14 ? 0.7 + (t / 0.14) * 0.45 : 1.15 - (t - 0.14) * 0.25;
      const alpha = t < 0.68 ? 1.0 : Math.max(0, 1 - (t - 0.68) / 0.32);

      ft.el.style.left = `${sx.toFixed(1)}px`;
      ft.el.style.top = `${sy.toFixed(1)}px`;
      ft.el.style.transform = `translate(-50%, -50%) scale(${pop.toFixed(3)})`;
      ft.el.style.opacity = alpha.toFixed(3);
    }

    syncEnemyHpBars(enemies, camera, viewW, viewH, hideBars);
  }

  return {
    spawnHitBurst,
    spawnDashStreak,
    spawnDefeatBurst,
    spawnDamageNumber,
    update,
  };
}
