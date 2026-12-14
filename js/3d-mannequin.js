// =========================================================================
// МОДУЛЬ js/3d-mannequin.js: Скульптурный 3D-манекен по 19 меркам ЦНИИШП
// =========================================================================

class ParametricMannequin {
    constructor() {
        this.group = new THREE.Group();
        this.group.name = 'MannequinGroup';

        this.arrangementGroup = new THREE.Group();
        this.arrangementGroup.name = 'ArrangementPointsGroup';
        this.arrangementPoints = new Array();

        // Базовый набор из 19 мерок ЦНИИШП / ГОСТ (типовая фигура р.46: 170-92-98)
        this.params = {
            R: 170,
            Ssh: 18.2,
            Sg1: 43.5,
            Sg2: 48.5,
            Sg3: 46.0,
            St: 36.0,
            Sb: 49.0,
            Shg: 17.2,
            Shg2: 20.4,
            Shs: 18.0,
            Dts2: 43.0,
            Dtp2: 44.2,
            Vg2: 26.5,
            Vprz2: 21.2,
            Vpk2s: 43.2,
            Vpk2p: 24.5,
            Shp: 13.2,
            Op: 28.5,
            Dr: 57.0,
            chest: 92,
            waist: 72,
            hips: 98,
            height: 170
        };

        this.bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0xe8d5dc,
            roughness: 0.54,
            metalness: 0.04
        });

        this.jointMaterial = new THREE.MeshStandardMaterial({
            color: 0xd5bcc5,
            roughness: 0.62,
            metalness: 0.04
        });

        this.lineMaterial = new THREE.LineBasicMaterial({
            color: 0xd81b60,
            transparent: true,
            opacity: 0.45
        });

        this.torsoSections = new Array();
        this.limbCapsules = new Array();
        this.build();
    }

    updateParams(newParams) {
        Object.assign(this.params, newParams);
        if (typeof newParams.R === 'number') this.params.height = newParams.R;
        if (typeof newParams.Sg3 === 'number') this.params.chest = newParams.Sg3 * 2;
        if (typeof newParams.St === 'number') this.params.waist = newParams.St * 2;
        if (typeof newParams.Sb === 'number') this.params.hips = newParams.Sb * 2;
        this.build();
    }

    clearGroup(grp) {
        while (grp.children.length > 0) {
            const child = grp.children.at(0);
            if (child.geometry) child.geometry.dispose();
            grp.remove(child);
        }
    }

    build() {
        this.clearGroup(this.group);
        this.clearGroup(this.arrangementGroup);
        this.arrangementPoints = new Array();
        this.torsoSections = new Array();
        this.limbCapsules = new Array();

        const p = this.params;
        const R = p.R || p.height || 170;
        const hScale = R / 170;

        // Полные обхваты (см) из полуобхватов
        const og1 = (p.Sg1 || 43.5) * 2;
        const og2 = (p.Sg2 || 48.5) * 2;
        const og3 = (p.Sg3 || 46.0) * 2;
        const ot = (p.St || 36.0) * 2;
        const ob = (p.Sb || 49.0) * 2;
        const osh = (p.Ssh || 18.2) * 2;

        // Ключевые вертикальные уровни тела (от пола Y = 0)
        const yWaist = 104 * hScale;
        const yHipBottom = 78 * hScale;
        const yHips = 87.5 * hScale;

        // Уровень основания шеи сзади (7-й шейный позвонок) по мерке Дтс2
        const dts2 = p.Dts2 || 43.0;
        const dtp2 = p.Dtp2 || 44.2;
        const vg2 = p.Vg2 || 26.5;
        const vprz2 = p.Vprz2 || 21.2;
        const vpk2s = p.Vpk2s || 43.2;

        const yNeckBase = yWaist + dts2 * 0.96;
        const yNeckTop = yNeckBase + 7.2 * hScale;

        // Высота плечевой точки с учётом косой высоты плеча спинки Впк2(с) и ширины плеча Шп
        const shoulderDrop = Math.max(2.2, Math.min(6.5, (dts2 - vpk2s * 0.92) + (p.Shp || 13.2) * 0.24));
        const yShoulder = yNeckBase - shoulderDrop;

        // Уровень подмышечной впадины (по высоте проймы задней Впрз2) и уровень выступающих точек груди (по Вг2 и Дтп2)
        const yUnderarm = yNeckBase - vprz2 * 0.95;
        const yBust = Math.max(yWaist + 10, Math.min(yUnderarm - 1.5, yNeckBase - (vg2 - (dtp2 - dts2) * 0.65) * 0.88));
        const yUnderbust = (yBust + yWaist) * 0.52;

        // Полуоси сечений по реальным меркам
        const neckR = Math.max(4.4, (osh / (2 * Math.PI)) * 0.96);

        // Ширина плечевого пояса по меркам Шс и Шп
        const shs = p.Shs || 18.0;
        const shp = p.Shp || 13.2;
        const shoulderRx = Math.max(15.5, (shs * 0.5) + shp * 0.86);
        const shoulderRz = Math.max(6.8, (og1 / (2 * Math.PI)) * 0.68);

        // Грудная клетка и бюст (учитываем разницу Сг2 - Сг1, Шг2, Шс и баланс Дтп2 - Дтс2)
        const shg = p.Shg || 17.2;
        const shg2 = p.Shg2 || 20.4;
        const chestRx = Math.max(13.5, (og3 / (2 * Math.PI)) * 1.12 + (shg2 + shs - og3 * 0.42) * 0.15);
        const chestRz = Math.max(9.5, (og3 / (2 * Math.PI)) * 0.83);

        // Интенсивность скульптурного бюста и лопаток
        const cupProjection = Math.max(1.2, Math.min(4.8, (og2 - og1) * 0.26 + Math.max(0, dtp2 - dts2) * 0.45));
        const bustSpanAngle = Math.max(0.28, Math.min(0.52, (shg / (chestRx * 2)) * 0.72));
        const scapulaDepth = Math.max(0.6, Math.min(1.8, (shs / 36) * 1.15));

        // Талия и бёдра
        const waistRx = Math.max(10.0, (ot / (2 * Math.PI)) * 1.14);
        const waistRz = Math.max(7.8, (ot / (2 * Math.PI)) * 0.85);

        const hipsRx = Math.max(14.0, (ob / (2 * Math.PI)) * 1.18);
        const hipsRz = Math.max(10.5, (ob / (2 * Math.PI)) * 0.83);

             // Базовый гладкий каркас грудной клетки (без угловатых ступенек)
      const baseChestRx = chestRx * 0.98;
      const baseChestRz = chestRz * 0.94;

      // Параметры двух округлых анатомических полусфер груди (по Шг, Вг2 и разнице Сг2 - Сг1)
      const bustHalfSep = Math.max(6.8, Math.min(chestRx * 0.62, (shg * 0.5) + 0.4));
      const cupRadius = Math.max(5.6, Math.min(8.6, 5.2 + cupProjection * 0.65));
      const cupForwardBoost = Math.max(1.8, cupProjection * 1.15);

      this.bustMounds = {
          yCenter: yBust - 0.4 * hScale,
          xOffset: bustHalfSep,
          radiusX: cupRadius * 1.04,
          radiusY: cupRadius * 0.98,
          depth: cupForwardBoost
      };

      const controlSections = new Array(
          { y: yHipBottom, rx: hipsRx * 0.86, rz: hipsRz * 0.82, zOff: -0.5, scapProj: 0, gluteProj: 0.6 },
          { y: yHips,      rx: hipsRx,        rz: hipsRz,        zOff: -0.9, scapProj: 0, gluteProj: 1.45 },
          { y: (yHips + yWaist) * 0.5, rx: (hipsRx + waistRx) * 0.51, rz: (hipsRz + waistRz) * 0.5, zOff: -0.2, scapProj: 0, gluteProj: 0.55 },
          { y: yWaist,     rx: waistRx,       rz: waistRz,       zOff: 0.35, scapProj: 0.2, gluteProj: -0.35 },
          { y: yUnderbust, rx: (waistRx + baseChestRx) * 0.50, rz: (waistRz + baseChestRz) * 0.51, zOff: 0.55, scapProj: scapulaDepth * 0.45, gluteProj: 0 },
          { y: yBust,      rx: baseChestRx,   rz: baseChestRz,   zOff: 0.85, scapProj: scapulaDepth * 0.85, gluteProj: 0 },
          { y: yUnderarm,  rx: (baseChestRx + shoulderRx) * 0.50, rz: (baseChestRz + shoulderRz) * 0.52, zOff: 0.45, scapProj: scapulaDepth, gluteProj: 0 },
          { y: yShoulder,  rx: shoulderRx,    rz: shoulderRz,    zOff: -0.25, scapProj: scapulaDepth * 0.55, gluteProj: 0 },
          { y: yNeckBase,  rx: neckR * 1.16,  rz: neckR * 1.06,  zOff: -0.15, scapProj: 0, gluteProj: 0 },
          { y: yNeckTop,   rx: neckR,         rz: neckR,         zOff: 0.05, scapProj: 0, gluteProj: 0 }
      );

      // Сгущаем профиль по высоте до 54 плавных сечений, чтобы грудь и талия были идеально округлыми
      const sections = this.densifyTorsoSections(controlSections, 54);
      const torsoGeo = this.createSculptedTorsoGeometry(sections, 72);

        const torsoMesh = new THREE.Mesh(torsoGeo, this.bodyMaterial);
        torsoMesh.castShadow = true;
        torsoMesh.receiveShadow = true;
        this.group.add(torsoMesh);

        // Заглушка верха шеи
        const topCap = new THREE.Mesh(new THREE.CircleGeometry(neckR, 32), this.jointMaterial);
        topCap.rotation.x = -Math.PI / 2;
        topCap.position.set(0, yNeckTop, 0.05);
        this.group.add(topCap);

              // Скульптурная портновская голова + аналитический коллайдер головы
      const headScale = Math.pow(hScale, 0.4);
      const headR = 9.4 * headScale;
      const headCenterY = yNeckTop + 11.0 * headScale;
      const headCenterZ = 0.45;

      const headGroup = new THREE.Group();
      const headGeo = new THREE.SphereGeometry(headR, 32, 24);
      headGeo.scale(0.85, 1.18, 0.96);
      const headMesh = new THREE.Mesh(headGeo, this.bodyMaterial);
      headMesh.position.set(0, headCenterY, headCenterZ);
      headMesh.castShadow = true;
      headGroup.add(headMesh);
      this.group.add(headGroup);

      this.headCollider = {
          cx: 0,
          cy: headCenterY,
          cz: headCenterZ,
          rx: headR * 0.85 + 0.5,
          ry: headR * 1.18 + 0.5,
          rz: headR * 0.96 + 0.5
      };


        // Руки по реальным меркам Оп (обхват плеча) и Др (длина руки)
        const op = p.Op || 28.5;
        const dr = p.Dr || 57.0;
        const upperArmR = Math.max(3.2, op / (2 * Math.PI));
        const elbowR = upperArmR * 0.82;
        const wristR = upperArmR * 0.60;
        const armLength = Math.max(44, dr * 0.94);

        [-1, 1].forEach(side => {
            const armGroup = new THREE.Group();
            const attachX = side * (shoulderRx + upperArmR * 0.35);
            const attachY = yShoulder - 1.8 * hScale;
            armGroup.position.set(attachX, attachY, -0.25);
            armGroup.rotation.z = side * 0.36;

            const shoulderSphere = new THREE.Mesh(new THREE.SphereGeometry(upperArmR * 1.02, 20, 16), this.jointMaterial);
            armGroup.add(shoulderSphere);

            const armSections = new Array(
                { y: -armLength,        rx: wristR * 1.08,    rz: wristR * 0.85,    zOff: 0.2 },
                { y: -armLength * 0.52, rx: elbowR,           rz: elbowR * 0.96,    zOff: -0.25 },
                { y: -armLength * 0.22, rx: upperArmR * 0.98, rz: upperArmR * 1.02, zOff: 0.0 },
                { y: 0,                 rx: upperArmR,        rz: upperArmR,        zOff: 0.0 }
            );
            const armGeo = this.createSimpleLoftGeometry(armSections, 24);
            const armMesh = new THREE.Mesh(armGeo, this.bodyMaterial);
            armMesh.castShadow = true;
            armGroup.add(armMesh);

            const handMesh = new THREE.Mesh(new THREE.SphereGeometry(wristR * 1.15, 16, 12), this.jointMaterial);
            handMesh.scale.set(0.75, 1.55, 0.55);
            handMesh.position.set(0, -armLength - wristR * 1.1, 0.2);
            armGroup.add(handMesh);

            this.group.add(armGroup);
        });

        // Анатомические ноги (бедро -> колено -> икра -> щиколотка -> стопа)
        const legLength = yHipBottom + 3.5 * hScale;
        const thighR = hipsRx * 0.45;
        const kneeR = 5.1 * Math.pow(ob / 98, 0.28);
        const calfR = 5.4 * Math.pow(ob / 98, 0.26);
        const ankleR = 3.2 * Math.pow(ob / 98, 0.24);

        [-1, 1].forEach(side => {
            const legSections = new Array(
                { y: 0,                  rx: ankleR,         rz: ankleR * 1.08,  zOff: -0.6 },
                { y: 24 * hScale,        rx: calfR * 0.96,   rz: calfR * 1.05,   zOff: -1.1 },
                { y: 44 * hScale,        rx: kneeR,          rz: kneeR * 1.02,   zOff: -0.2 },
                { y: 64 * hScale,        rx: thighR * 0.86,  rz: thighR * 0.92,  zOff: -0.3 },
                { y: legLength,          rx: thighR,         rz: thighR * 0.95,  zOff: -0.4 }
            );
            const legGeo = this.createSimpleLoftGeometry(legSections, 28);
            const legMesh = new THREE.Mesh(legGeo, this.bodyMaterial);
            legMesh.position.set(side * (hipsRx * 0.42), 0, 0);
            legMesh.rotation.z = -side * 0.025;
            legMesh.castShadow = true;
            legMesh.receiveShadow = true;
            this.group.add(legMesh);
        });

              const findClosestSection = (targetY) => {
          let best = sections.at(0);
          let minD = Infinity;
          sections.forEach(s => {
              const d = Math.abs(s.y - targetY);
              if (d < minD) { minD = d; best = s; }
          });
          return best;
      };

      // Конструктивные линии на манекене (линия груди, талии, бёдер)
      this.addSculptedContourRing(findClosestSection(yBust));  // Линия груди (Сг3)
      this.addSculptedContourRing(findClosestSection(yWaist)); // Линия талии (Ст)
      this.addSculptedContourRing(findClosestSection(yHips));  // Линия бёдер (Сб)


              // Точки посадки деталей (Arrangement Points)
      this.buildArrangementPoints({
          yBust, yWaist, yHips, yShoulder, yNeckBase, yNeckTop,
          neckR,
          chestRx, chestRz: chestRz + cupProjection * 0.75,
          waistRx, waistRz,
          hipsRx, hipsRz: hipsRz + 1.2,
          shoulderRx, armLength, hScale
      });

        this.group.add(this.arrangementGroup);

        // Сохраняем скульптурные сечения торса для точных коллизий ткани
        this.torsoSections = sections.map(s => ({
            y: s.y,
            rx: s.rx + 0.42,
            rz: s.rz + 0.42,
            zOff: s.zOff,
            bustProj: s.bustProj || 0,
            bustSpan: s.bustSpan || 0.38,
            scapProj: s.scapProj || 0,
            gluteProj: s.gluteProj || 0
        }));

        // Капсулы коллизий ног, плечевого пояса и рук
        [-1, 1].forEach(side => {
            const topX = side * (hipsRx * 0.42);
            const topY = yHipBottom + 3 * hScale;
            const botX = topX + Math.sin(side * 0.025) * legLength;
            const botY = topY - Math.cos(side * 0.025) * legLength;
            this.limbCapsules.push({
                ax: topX, ay: topY, az: -0.4,
                bx: botX, by: botY, bz: -0.4,
                rA: thighR + 0.45,
                rB: ankleR + 0.45
            });
        });

        [-1, 1].forEach(side => {
            this.limbCapsules.push({
                ax: side * neckR * 0.9, ay: yNeckBase - 0.5 * hScale, az: -0.2,
                bx: side * (shoulderRx + upperArmR * 0.35), by: yShoulder - 2.0 * hScale, bz: -0.25,
                rA: 3.1 * hScale,
                rB: upperArmR + 0.45
            });
        });

        [-1, 1].forEach(side => {
            const topX = side * (shoulderRx + upperArmR * 0.35);
            const topY = yShoulder - 1.8 * hScale;
            const botX = topX + Math.sin(side * 0.36) * armLength;
            const botY = topY - Math.cos(side * 0.36) * armLength;
            this.limbCapsules.push({
                ax: topX, ay: topY, az: -0.25,
                bx: botX, by: botY, bz: -0.25,
                rA: upperArmR + 0.42,
                rB: wristR + 0.42
            });
        });
    }

      densifyTorsoSections(ctrl, totalRings) {
      const res = new Array();
      const minY = ctrl.at(0).y;
      const maxY = ctrl.at(ctrl.length - 1).y;
      const n = ctrl.length;

      const smoothStep = (t) => t * t * (3 - 2 * t);

      for (let i = 0; i < totalRings; i++) {
          const y = minY + (i / (totalRings - 1)) * (maxY - minY);
          let idx = 0;
          while (idx < n - 2 && ctrl.at(idx + 1).y < y) idx++;
          const s0 = ctrl.at(idx);
          const s1 = ctrl.at(idx + 1);
          const rawT = Math.max(0, Math.min(1, (y - s0.y) / ((s1.y - s0.y) || 1)));
          const t = smoothStep(rawT);

          res.push({
              y: y,
              rx: s0.rx + (s1.rx - s0.rx) * t,
              rz: s0.rz + (s1.rz - s0.rz) * t,
              zOff: s0.zOff + (s1.zOff - s0.zOff) * t,
              scapProj: (s0.scapProj || 0) + ((s1.scapProj || 0) - (s0.scapProj || 0)) * t,
              gluteProj: (s0.gluteProj || 0) + ((s1.gluteProj || 0) - (s0.gluteProj || 0)) * t
          });
      }
      return res;
  }

  // Вычисляет скульптурную точку поверхности торса для сечения sec и угла theta
  evalTorsoSurfacePoint(sec, theta) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let x = cosT * sec.rx;
      let z = sinT * sec.rz + sec.zOff;

      // 1. Округлые сферические полусферы груди спереди (sinT > 0)
      if (sinT > 0 && this.bustMounds) {
          const bm = this.bustMounds;
          const dy = (sec.y - bm.yCenter) / (bm.radiusY || 1);

          [-1, 1].forEach(side => {
              const dx = (x - side * bm.xOffset) / (bm.radiusX || 1);
              const rSq = dx * dx + dy * dy;
              if (rSq < 1.0) {
                  // Купол эллипсоида/сферы + плавное сопряжение у основания груди
                  const dome = Math.pow(1.0 - rSq, 0.62);
                  z += bm.depth * dome * Math.pow(sinT, 0.5);
              }
          });

          // Мягкая ложбинка грудины между левой и правой грудью
          if (Math.abs(dy) < 0.85 && Math.abs(x) < bm.xOffset * 0.45) {
              const centerWeight = (1.0 - Math.abs(x) / (bm.xOffset * 0.45)) * (1.0 - Math.abs(dy) / 0.85);
              z += bm.depth * 0.14 * centerWeight;
          }
      }


        // 2. Рельеф лопаток и позвоночной ложбинки на спине (sinT < 0)
        if (sinT < 0 && sec.scapProj > 0) {
            const backAngle = Math.atan2(cosT, -sinT);
            const scapL = Math.exp(-Math.pow((backAngle - 0.42) / 0.28, 2));
            const scapR = Math.exp(-Math.pow((backAngle + 0.42) / 0.28, 2));
            const spineGroove = -0.45 * Math.exp(-Math.pow(backAngle / 0.14, 2));
            const backRelief = sec.scapProj * (scapL + scapR + spineGroove);
            z -= backRelief * Math.pow(-sinT, 0.8);
        }

        // 3. Рельеф ягодиц и поясничного прогиба на тазу/талии (sinT < 0)
        if (sinT < 0 && sec.gluteProj !== 0) {
            const backAngle = Math.atan2(cosT, -sinT);
            const gluteL = Math.exp(-Math.pow((backAngle - 0.36) / 0.32, 2));
            const gluteR = Math.exp(-Math.pow((backAngle + 0.36) / 0.32, 2));
            const cleft = -0.35 * Math.exp(-Math.pow(backAngle / 0.12, 2));
            const gluteRelief = sec.gluteProj * (gluteL + gluteR + cleft);
            z -= gluteRelief * Math.pow(-sinT, 0.8);
        }

        return { x, z };
    }

    createSculptedTorsoGeometry(sections, radialSegments) {
        const positions = new Array();
        const indices = new Array();
        const uvs = new Array();

        const ringCount = sections.length;
        for (let r = 0; r < ringCount; r++) {
            const sec = sections.at(r);
            const v = r / (ringCount - 1);

            for (let s = 0; s <= radialSegments; s++) {
                const u = s / radialSegments;
                const theta = u * Math.PI * 2;
                const pt = this.evalTorsoSurfacePoint(sec, theta);
                positions.push(pt.x, sec.y, pt.z);
                uvs.push(u, v);
            }
        }

        const stride = radialSegments + 1;
        for (let r = 0; r < ringCount - 1; r++) {
            for (let s = 0; s < radialSegments; s++) {
                const a = r * stride + s;
                const b = (r + 1) * stride + s;
                const c = (r + 1) * stride + (s + 1);
                const d = r * stride + (s + 1);

                indices.push(a, d, b);
                indices.push(b, d, c);
            }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    createSimpleLoftGeometry(sections, radialSegments) {
        const positions = new Array();
        const indices = new Array();
        const uvs = new Array();

        const ringCount = sections.length;
        for (let r = 0; r < ringCount; r++) {
            const sec = sections.at(r);
            const v = r / (ringCount - 1);
            for (let s = 0; s <= radialSegments; s++) {
                const u = s / radialSegments;
                const theta = u * Math.PI * 2;
                positions.push(Math.cos(theta) * sec.rx, sec.y, Math.sin(theta) * sec.rz + (sec.zOff || 0));
                uvs.push(u, v);
            }
        }

        const stride = radialSegments + 1;
        for (let r = 0; r < ringCount - 1; r++) {
            for (let s = 0; s < radialSegments; s++) {
                const a = r * stride + s;
                const b = (r + 1) * stride + s;
                const c = (r + 1) * stride + (s + 1);
                const d = r * stride + (s + 1);
                indices.push(a, d, b);
                indices.push(b, d, c);
            }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    addSculptedContourRing(sec) {
        const pts = new Array();
        const segs = 72;
        const ringSec = Object.assign({}, sec, { rx: sec.rx + 0.16, rz: sec.rz + 0.16 });
        for (let i = 0; i <= segs; i++) {
            const theta = (i / segs) * Math.PI * 2;
            const pt = this.evalTorsoSurfacePoint(ringSec, theta);
            pts.push(new THREE.Vector3(pt.x, sec.y, pt.z));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, this.lineMaterial);
        this.group.add(line);
    }

    // Коллизии ткани со скульптурным телом манекена (включая рельеф груди, лопаток и рук/ног)
    resolvePointCollision(p) {
        if (!this.torsoSections || this.torsoSections.length < 2) return;

        const minSecY = this.torsoSections.at(0).y;
        const maxSecY = this.torsoSections.at(this.torsoSections.length - 1).y;
        if (p.y >= minSecY - 1.0 && p.y <= maxSecY + 1.0) {
            let idx = 0;
            while (idx < this.torsoSections.length - 2 && this.torsoSections.at(idx + 1).y < p.y) {
                idx++;
            }
            const s0 = this.torsoSections.at(idx);
            const s1 = this.torsoSections.at(idx + 1);
            const span = (s1.y - s0.y) || 1;
            const t = Math.max(0, Math.min(1, (p.y - s0.y) / span));

                      const interpSec = {
              y: p.y,
              rx: s0.rx + (s1.rx - s0.rx) * t,
              rz: s0.rz + (s1.rz - s0.rz) * t,
              zOff: s0.zOff + (s1.zOff - s0.zOff) * t,
              scapProj: (s0.scapProj || 0) + ((s1.scapProj || 0) - (s0.scapProj || 0)) * t,
              gluteProj: (s0.gluteProj || 0) + ((s1.gluteProj || 0) - (s0.gluteProj || 0)) * t
          };


            const dx = p.x;
            const dz = p.z - interpSec.zOff;
            const theta = Math.atan2(dz / (interpSec.rz || 1), dx / (interpSec.rx || 1));
            const surf = this.evalTorsoSurfacePoint(interpSec, theta);

            const surfDz = surf.z - interpSec.zOff;
            const surfDistSq = surf.x * surf.x + surfDz * surfDz;
            const ptDistSq = dx * dx + dz * dz;

            if (ptDistSq < surfDistSq && surfDistSq > 1e-6) {
                const scale = Math.sqrt(surfDistSq / (ptDistSq || 1e-6));
                p.x = dx * scale;
                p.z = interpSec.zOff + dz * scale;
                p.onBody = true;
            }
        }

        if (this.limbCapsules) {
            for (let k = 0; k < this.limbCapsules.length; k++) {
                const cap = this.limbCapsules.at(k);
                const abx = cap.bx - cap.ax;
                const aby = cap.by - cap.ay;
                const abz = cap.bz - cap.az;
                const abLenSq = abx * abx + aby * aby + abz * abz || 1;

                const apx = p.x - cap.ax;
                const apy = p.y - cap.ay;
                const apz = p.z - cap.az;

                const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq));
                const cx = cap.ax + abx * t;
                const cy = cap.ay + aby * t;
                const cz = cap.az + abz * t;

                const r = cap.rA + (cap.rB - cap.rA) * t;
                const dx = p.x - cx;
                const dy = p.y - cy;
                const dz = p.z - cz;
                const dSq = dx * dx + dy * dy + dz * dz;

                if (dSq < r * r) {
                    const d = Math.sqrt(dSq) || 1e-4;
                    const scale = r / d;
                    p.x = cx + dx * scale;
                    p.y = cy + dy * scale;
                    p.z = cz + dz * scale;
                    p.onBody = true;
                }
            }
        }
      // Коллизия с эллипсоидом головы (чтобы капюшон и шапка не проваливались сквозь голову)
      if (this.headCollider) {
          const hc = this.headCollider;
          const dx = (p.x - hc.cx) / hc.rx;
          const dy = (p.y - hc.cy) / hc.ry;
          const dz = (p.z - hc.cz) / hc.rz;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < 1.0) {
              const d = Math.sqrt(dSq) || 1e-4;
              const push = 1.0 / d;
              p.x = hc.cx + dx * push * hc.rx;
              p.y = hc.cy + dy * push * hc.ry;
              p.z = hc.cz + dz * push * hc.rz;
              p.onBody = true;
          }
      }

        if (p.y < 0.2) p.y = 0.2;
    }

      buildArrangementPoints(m) {
      const yTopChest = m.yShoulder + 4.8 * m.hScale;
      const yTopBottom = m.yWaist + 1.0 * m.hScale;
      const yTopArm = m.yShoulder + 1.5 * m.hScale;
      const armXL = m.shoulderRx + 6.5;
      const armXR = -m.shoulderRx - 6.5;

      const armLen = m.armLength || 54 * m.hScale;
      const wristXL = armXL + Math.sin(0.36) * (armLen * 0.88);
      const wristXR = armXR - Math.sin(0.36) * (armLen * 0.88);
      const wristY = (m.yShoulder - 1.8 * m.hScale) - Math.cos(0.36) * (armLen * 0.88);

      const ankleXL = m.hipsRx * 0.42;
      const ankleXR = -m.hipsRx * 0.42;
      const ankleY = 12 * m.hScale;

        const specs = new Array(
            { id: 'front_chest',   label: 'Полочка — Середина',     pos: new Array(0, m.yBust, m.chestRz + 5.5), alignTopToY: yTopChest, rotY: 0, radius: m.chestRx * 1.28 },
            { id: 'front_chest_r', label: 'Полочка — Правый бок',   pos: new Array(-m.chestRx * 0.68, m.yBust, m.chestRz * 0.78 + 4.8), alignTopToY: yTopChest, rotY: -0.58, radius: m.chestRx * 0.95 },
            { id: 'front_chest_l', label: 'Полочка — Левый бок',    pos: new Array(m.chestRx * 0.68, m.yBust, m.chestRz * 0.78 + 4.8), alignTopToY: yTopChest, rotY: 0.58, radius: m.chestRx * 0.95 },

            { id: 'back_chest',    label: 'Спинка — Середина',      pos: new Array(0, m.yBust, -m.chestRz - 5.5), alignTopToY: yTopChest, rotY: Math.PI, radius: m.chestRx * 1.28 },
            { id: 'back_chest_r',  label: 'Спинка — Правый бок',    pos: new Array(-m.chestRx * 0.68, m.yBust, -m.chestRz * 0.78 - 4.8), alignTopToY: yTopChest, rotY: Math.PI + 0.58, radius: m.chestRx * 0.95 },
            { id: 'back_chest_l',  label: 'Спинка — Левый бок',     pos: new Array(m.chestRx * 0.68, m.yBust, -m.chestRz * 0.78 - 4.8), alignTopToY: yTopChest, rotY: Math.PI - 0.58, radius: m.chestRx * 0.95 },

            { id: 'waist_belt',    label: 'Пояс (Талия)',           pos: new Array(0, m.yWaist, m.waistRz + 2.8), alignTopToY: m.yWaist + 3.5 * m.hScale, rotY: 0, radius: m.waistRx + 2.2, ellipseRx: m.waistRx + 2.2, ellipseRz: m.waistRz + 2.2, zCenter: 0.35 },
            { id: 'front_skirt',   label: 'Юбка перед — Середина',  pos: new Array(0, m.yHips - 4, m.hipsRz + 5.2), alignTopToY: yTopBottom, rotY: 0, radius: m.hipsRx * 1.22 },
            { id: 'front_skirt_r', label: 'Юбка перед — Правый бок',pos: new Array(-m.hipsRx * 0.68, m.yHips - 4, m.hipsRz * 0.78 + 4.8), alignTopToY: yTopBottom, rotY: -0.58, radius: m.hipsRx * 0.92 },
            { id: 'front_skirt_l', label: 'Юбка перед — Левый бок', pos: new Array(m.hipsRx * 0.68, m.yHips - 4, m.hipsRz * 0.78 + 4.8), alignTopToY: yTopBottom, rotY: 0.58, radius: m.hipsRx * 0.92 },
            { id: 'back_skirt',    label: 'Юбка зад — Середина',    pos: new Array(0, m.yHips - 4, -m.hipsRz - 5.2), alignTopToY: yTopBottom, rotY: Math.PI, radius: m.hipsRx * 1.22 },
            { id: 'back_skirt_r',  label: 'Юбка зад — Правый бок',  pos: new Array(-m.hipsRx * 0.68, m.yHips - 4, -m.hipsRz * 0.78 - 4.8), alignTopToY: yTopBottom, rotY: Math.PI + 0.58, radius: m.hipsRx * 0.92 },
            { id: 'back_skirt_l',  label: 'Юбка зад — Левый бок',   pos: new Array(m.hipsRx * 0.68, m.yHips - 4, -m.hipsRz * 0.78 - 4.8), alignTopToY: yTopBottom, rotY: Math.PI - 0.58, radius: m.hipsRx * 0.92 },

            { id: 'leg_front_r',   label: 'Брюки — Правая перед',   pos: new Array(-m.hipsRx * 0.45, m.yHips - 6, m.hipsRz * 0.72 + 5.2), alignTopToY: yTopBottom, rotY: 0, radius: m.hipsRx * 0.65 },
            { id: 'leg_front_l',   label: 'Брюки — Левая перед',    pos: new Array(m.hipsRx * 0.45, m.yHips - 6, m.hipsRz * 0.72 + 5.2), alignTopToY: yTopBottom, rotY: 0, radius: m.hipsRx * 0.65 },
            { id: 'leg_back_r',    label: 'Брюки — Правая зад',     pos: new Array(-m.hipsRx * 0.45, m.yHips - 6, -m.hipsRz * 0.72 - 5.2), alignTopToY: yTopBottom, rotY: Math.PI, radius: m.hipsRx * 0.65 },
            { id: 'leg_back_l',    label: 'Брюки — Левая зад',      pos: new Array(m.hipsRx * 0.45, m.yHips - 6, -m.hipsRz * 0.72 - 5.2), alignTopToY: yTopBottom, rotY: Math.PI, radius: m.hipsRx * 0.65 },

            { id: 'arm_left',       label: 'Рукав Л — Середина',          pos: new Array(armXL + 4.5, m.yShoulder - 16 * m.hScale, 0), alignTopToY: yTopArm, rotY: Math.PI / 2, radius: 7.8 },
            { id: 'arm_left_front', label: 'Рукав Л — Передняя половинка',pos: new Array(armXL + 2.0, m.yShoulder - 16 * m.hScale, 5.2), alignTopToY: yTopArm, rotY: 0.35, radius: 6.8 },
            { id: 'arm_left_back',  label: 'Рукав Л — Задняя половинка',  pos: new Array(armXL + 2.0, m.yShoulder - 16 * m.hScale, -5.2), alignTopToY: yTopArm, rotY: Math.PI - 0.35, radius: 6.8 },

                      { id: 'arm_right',       label: 'Рукав П — Середина',          pos: new Array(armXR - 4.5, m.yShoulder - 16 * m.hScale, 0), alignTopToY: yTopArm, rotY: -Math.PI / 2, radius: 7.8 },
          { id: 'arm_right_front', label: 'Рукав П — Передняя половинка',pos: new Array(armXR - 2.0, m.yShoulder - 16 * m.hScale, 5.2), alignTopToY: yTopArm, rotY: -0.35, radius: 6.8 },
          { id: 'arm_right_back',  label: 'Рукав П — Задняя половинка',  pos: new Array(armXR - 2.0, m.yShoulder - 16 * m.hScale, -5.2), alignTopToY: yTopArm, rotY: -Math.PI + 0.35, radius: 6.8 },

                    // Манжеты рук (запястья) и низ ног (щиколотки)
          { id: 'cuff_left',       label: 'Манжета Л — Запястье',        pos: new Array(wristXL + 3.8, wristY, 0), alignTopToY: wristY + 3.5 * m.hScale, rotY: Math.PI / 2, radius: 4.6 },
          { id: 'cuff_right',      label: 'Манжета П — Запястье',        pos: new Array(wristXR - 3.8, wristY, 0), alignTopToY: wristY + 3.5 * m.hScale, rotY: -Math.PI / 2, radius: 4.6 },
          { id: 'ankle_left',      label: 'Низ ноги Л — Щиколотка',      pos: new Array(ankleXL, ankleY, 5.2), alignTopToY: ankleY + 5.0 * m.hScale, rotY: 0, radius: 5.4 },
          { id: 'ankle_right',     label: 'Низ ноги П — Щиколотка',      pos: new Array(ankleXR, ankleY, 5.2), alignTopToY: ankleY + 5.0 * m.hScale, rotY: 0, radius: 5.4 },

          // Шея (воротник / стойка) и голова (капюшон / головной убор)
          { id: 'neck_collar',     label: 'Шея — Сзади',     pos: new Array(0, m.yNeckBase + 2.5 * m.hScale, -m.neckR - 1.8), alignTopToY: m.yNeckBase + 5.5 * m.hScale, rotY: Math.PI, radius: m.neckR + 1.8 },
          { id: 'neck_front',      label: 'Шея — Спереди',               pos: new Array(0, m.yNeckBase + 2.0 * m.hScale, m.neckR + 2.2), alignTopToY: m.yNeckBase + 5.0 * m.hScale, rotY: 0, radius: m.neckR + 2.0 },
                    { id: 'head_hood',       label: 'Голова — Капюшон',            pos: new Array(0, m.yNeckTop + 10.0 * m.hScale, -14.5), alignTopToY: m.yNeckTop + 24.5 * m.hScale, rotY: Math.PI, radius: 13.0 },

          { id: 'head_hat',        label: 'Голова — Головной убор',      pos: new Array(0, m.yNeckTop + 14.0 * m.hScale, 10.5), alignTopToY: m.yNeckTop + 22.5 * m.hScale, rotY: 0, radius: 10.4 }
      );



        const sphereGeo = new THREE.SphereGeometry(1.35, 16, 12);
        const sphereMat = new THREE.MeshBasicMaterial({ color: 0x2196f3 });

        specs.forEach(sp => {
            const mesh = new THREE.Mesh(sphereGeo, sphereMat);
            mesh.position.set(sp.pos.at(0), sp.pos.at(1), sp.pos.at(2));
            mesh.userData = sp;
            this.arrangementGroup.add(mesh);
            this.arrangementPoints.push(sp);
        });
    }
}
