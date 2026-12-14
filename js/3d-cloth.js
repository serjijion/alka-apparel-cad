// =========================================================================
// МОДУЛЬ js/3d-cloth.js: Триангуляция 2D-лекал в 3D-сетку ткани и посадка
// =========================================================================

class GarmentPiece3D {
    constructor(instance, template, zoneSpec, colorHex = 0xf8bbd0) {
        this.instanceId = instance.id;
        this.templateId = template.id;
        this.name = template.name || 'Деталь';
        this.zoneId = zoneSpec.id;

        this.particles = new Array();
        this.triangles = new Array();
        this.springs = new Array();
        this.boundaryParticleIndices = new Array();

        this.mesh = null;
        this.wireframe = null;
        this.group = new THREE.Group();
        this.group.name = 'GarmentPiece_' + this.instanceId;

        this.material = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.72,
            metalness: 0.04,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        });

        this.buildTriangulatedMesh(template, instance, zoneSpec);
    }

    static isPointInPolygon(x, y, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly.at(i).x, yi = poly.at(i).y;
            const xj = poly.at(j).x, yj = poly.at(j).y;
            const intersect = ((yi > y) !== (yj > y)) &&
                (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    buildTriangulatedMesh(template, instance, zoneSpec) {
        const pxPerCm = (typeof PIXELS_PER_CM !== 'undefined' && PIXELS_PER_CM > 0) ? PIXELS_PER_CM : 10;

        const rawPolyCm = template.points.map(pt => ({
            x: (instance.isMirrored ? -pt.x : pt.x) / pxPerCm,
            y: -pt.y / pxPerCm
        }));

        const dartsCm = (template.darts || new Array()).map(dItem => {
            const pts = Array.isArray(dItem) ? dItem : (dItem.poly || new Array());
            return pts.map(pt => ({
                x: (instance.isMirrored ? -pt.x : pt.x) / pxPerCm,
                y: -pt.y / pxPerCm
            }));
        }).filter(poly => poly.length >= 3);

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        rawPolyCm.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });

                const widthCm = Math.max(1, maxX - minX);
        const heightCm = Math.max(1, maxY - minY);
        const centerX = (minX + maxX) * 0.5;
        const centerY = (minY + maxY) * 0.5;

        this.centerXCm = centerX;
        this.centerYCm = centerY;
        this.isMirroredInst = Boolean(instance.isMirrored);

                  const minSideCm = Math.min(widthCm, heightCm);
      const stepCm = minSideCm < 14
          ? Math.max(0.85, minSideCm / 7)
          : Math.max(1.3, Math.min(1.9, Math.max(widthCm, heightCm) / 30));


        const cols = Math.ceil(widthCm / stepCm) + 2;
        const rows = Math.ceil(heightCm / stepCm) + 2;

              const isInsideGarment = (x, y) => {
          if (!GarmentPiece3D.isPointInPolygon(x, y, rawPolyCm)) return false;
          for (let dPoly of dartsCm) {
              if (GarmentPiece3D.isPointInPolygon(x, y, dPoly)) return false;
          }
          return true;
      };

      const addUniqueNode = (x, y, isBoundary = false) => {
          const u = x - centerX;
          const v = y - centerY;
          for (let k = 0; k < this.particles.length; k++) {
              const ex = this.particles.at(k);
              if (Math.hypot(ex.u2d - u, ex.v2d - v) < stepCm * 0.32) {
                  return k;
              }
          }
          const idx = this.particles.length;
          if (isBoundary) this.boundaryParticleIndices.push(idx);
          this.particles.push({
              u2d: u,
              v2d: v,
              x: 0, y: 0, z: 0,
              oldX: 0, oldY: 0, oldZ: 0,
              initX: 0, initY: 0, initZ: 0,
              pinned: false
          });
          return idx;
      };

            // 1. Узлы внешнего контура лекала (плотный шаг для бесшовной стыковки деталей)
      const sampledOutline = this.resamplePolygon(rawPolyCm, stepCm * 0.6);
      sampledOutline.forEach(pt => addUniqueNode(pt.x, pt.y, true));


      // 2. Узлы по контурам внутренних вытачек (чтобы вытачки сшивались идеально ровно)
      dartsCm.forEach(dPoly => {
          const sampledDart = this.resamplePolygon(dPoly, stepCm * 0.95);
          sampledDart.forEach(pt => addUniqueNode(pt.x, pt.y, true));
      });

      // 3. Внутренние узлы сетки с отступом от границ, чтобы не было вырожденных узких треугольников
      const minBorderClearance = stepCm * 0.42;
      const distToSegments = (px, py, poly) => {
          let minD = Infinity;
          for (let i = 0; i < poly.length; i++) {
              const a = poly.at(i);
              const b = poly.at((i + 1) % poly.length);
                const dx = b.x - a.x, dy = b.y - a.y;
                const l2 = dx * dx + dy * dy;
                const t = l2 < 1e-8 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
                const d = Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
                if (d < minD) minD = d;
            }
            return minD;
        };

        for (let r = 0; r < rows; r++) {
            const y = minY + r * (stepCm * 0.866);
            const rowOffset = (r % 2 === 1) ? stepCm * 0.5 : 0;
            for (let c = 0; c < cols; c++) {
                const x = minX + c * stepCm + rowOffset;
                if (isInsideGarment(x, y) && distToSegments(x, y, rawPolyCm) > minBorderClearance) {
                    let farFromDarts = true;
                    for (let dPoly of dartsCm) {
                        if (distToSegments(x, y, dPoly) <= minBorderClearance) {
                            farFromDarts = false;
                            break;
                        }
                    }
                    if (farFromDarts) addUniqueNode(x, y, false);
                }
            }
        }

        // 4. Сплошная триангуляция Делоне (Bowyer-Watson) — 0 пустых треугольников и 0 дыр
        const rawTris = this.computeDelaunayTriangles();
        for (let t = 0; t < rawTris.length; t += 3) {
            const i0 = rawTris.at(t);
            const i1 = rawTris.at(t + 1);
            const i2 = rawTris.at(t + 2);
            const p0 = this.particles.at(i0);
            const p1 = this.particles.at(i1);
            const p2 = this.particles.at(i2);
          const cx = ((p0.u2d + p1.u2d + p2.u2d) / 3) + centerX;
          const cy = ((p0.v2d + p1.v2d + p2.v2d) / 3) + centerY;
          if (isInsideGarment(cx, cy)) {
              this.triangles.push(i0, i1, i2);
          }
          }



        this.buildInternalSprings();
        this.wrapAroundArrangementZone(zoneSpec);

                 this.baseColorHex = this.material ? this.material.color.getHex() : 0xf8bbd0;

      const positions = new Float32Array(this.particles.length * 3);
      const colors = new Float32Array(this.particles.length * 3);
      const uvs = new Float32Array(this.particles.length * 2);

      this.particles.forEach((p, idx) => {
          positions[idx * 3] = p.x;
          positions[idx * 3 + 1] = p.y;
          positions[idx * 3 + 2] = p.z;
          colors[idx * 3] = 0.12;
          colors[idx * 3 + 1] = 0.53;
          colors[idx * 3 + 2] = 0.90;
          uvs[idx * 2] = (p.u2d / widthCm) + 0.5;
          uvs[idx * 2 + 1] = (p.v2d / heightCm) + 0.5;
      });

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(this.triangles);
      geo.computeVertexNormals();


        this.mesh = new THREE.Mesh(geo, this.material);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.group.add(this.mesh);

        const wireGeo = new THREE.WireframeGeometry(geo);
        const wireMat = new THREE.LineBasicMaterial({
            color: 0xad1457,
            transparent: true,
            opacity: 0.16
        });
        this.wireframe = new THREE.LineSegments(wireGeo, wireMat);
        this.group.add(this.wireframe);
    }

        computeDelaunayTriangles() {
        const pts = this.particles.map((p, idx) => ({ x: p.u2d, y: p.v2d, idx }));
        const n = pts.length;
        if (n < 3) return new Array();

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        pts.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
        });

        const dx = maxX - minX;
        const dy = maxY - minY;
        const deltaMax = Math.max(dx, dy) * 10 || 100;
        const midX = (minX + maxX) * 0.5;
        const midY = (minY + maxY) * 0.5;

        const st0 = { x: midX - 20 * deltaMax, y: midY - deltaMax, idx: n };
        const st1 = { x: midX, y: midY + 20 * deltaMax, idx: n + 1 };
        const st2 = { x: midX + 20 * deltaMax, y: midY - deltaMax, idx: n + 2 };

        const allPts = pts.concat(new Array(st0, st1, st2));

        const makeCircumcircle = (i0, i1, i2) => {
            const p0 = allPts.at(i0), p1 = allPts.at(i1), p2 = allPts.at(i2);
            const ax = p1.x - p0.x, ay = p1.y - p0.y;
            const bx = p2.x - p0.x, by = p2.y - p0.y;
            const d = 2 * (ax * by - ay * bx);
            if (Math.abs(d) < 1e-10) {
                return { i0, i1, i2, cx: 0, cy: 0, rSq: Infinity };
            }
            const aSq = ax * ax + ay * ay;
            const bSq = bx * bx + by * by;
            const ux = (by * aSq - ay * bSq) / d;
            const uy = (ax * bSq - bx * aSq) / d;
            return {
                i0, i1, i2,
                cx: p0.x + ux,
                cy: p0.y + uy,
                rSq: ux * ux + uy * uy
            };
        };

        let triList = new Array(makeCircumcircle(n, n + 1, n + 2));

        for (let i = 0; i < n; i++) {
            const p = allPts.at(i);
            const badTris = new Array();
            const goodTris = new Array();

            for (let t = 0; t < triList.length; t++) {
                const tri = triList.at(t);
                const distSq = (p.x - tri.cx) * (p.x - tri.cx) + (p.y - tri.cy) * (p.y - tri.cy);
                if (distSq <= tri.rSq + 1e-7) {
                    badTris.push(tri);
                } else {
                    goodTris.push(tri);
                }
            }

            const polygonEdges = new Array();
            const isSharedEdge = (eA, eB) =>
                (eA.a === eB.a && eA.b === eB.b) || (eA.a === eB.b && eA.b === eB.a);

            for (let b = 0; b < badTris.length; b++) {
                const bt = badTris.at(b);
                const edges = new Array(
                    { a: bt.i0, b: bt.i1 },
                    { a: bt.i1, b: bt.i2 },
                    { a: bt.i2, b: bt.i0 }
                );
                for (let e = 0; e < 3; e++) {
                    const edge = edges.at(e);
                    let shared = false;
                    for (let b2 = 0; b2 < badTris.length; b2++) {
                        if (b === b2) continue;
                        const bt2 = badTris.at(b2);
                        const edges2 = new Array(
                            { a: bt2.i0, b: bt2.i1 },
                            { a: bt2.i1, b: bt2.i2 },
                            { a: bt2.i2, b: bt2.i0 }
                        );
                        if (edges2.some(e2 => isSharedEdge(edge, e2))) {
                            shared = true;
                            break;
                        }
                    }
                    if (!shared) polygonEdges.push(edge);
                }
            }

            triList = goodTris;
            for (let e = 0; e < polygonEdges.length; e++) {
                const edge = polygonEdges.at(e);
                triList.push(makeCircumcircle(edge.a, edge.b, i));
            }
        }

        const resultIndices = new Array();
        for (let t = 0; t < triList.length; t++) {
            const tri = triList.at(t);
            if (tri.i0 < n && tri.i1 < n && tri.i2 < n) {
                resultIndices.push(tri.i0, tri.i1, tri.i2);
            }
        }
        return resultIndices;
    }

    resamplePolygon(poly, maxSegLen) {
        const res = new Array();
        for (let i = 0; i < poly.length; i++) {
            const a = poly.at(i);
            const b = poly.at((i + 1) % poly.length);
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            const steps = Math.max(1, Math.ceil(dist / maxSegLen));
            for (let s = 0; s < steps; s++) {
                const t = s / steps;
                res.push({
                    x: a.x + (b.x - a.x) * t,
                    y: a.y + (b.y - a.y) * t
                });
            }
        }
        return res;
    }

         wrapAroundArrangementZone(zoneSpec) {
      const px = zoneSpec.pos.at(0);
      const py = zoneSpec.pos.at(1);
      const pz = zoneSpec.pos.at(2);
      const centerPos = new THREE.Vector3(px, py, pz);
      const rotY = zoneSpec.rotY || 0;

      const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
      const right = new THREE.Vector3(Math.cos(rotY), 0, -Math.sin(rotY));

      let maxV = -Infinity;
      this.particles.forEach(p => { if (p.v2d > maxV) maxV = p.v2d; });
      const baseY = (typeof zoneSpec.alignTopToY === 'number' && isFinite(maxV))
          ? (zoneSpec.alignTopToY - maxV)
          : centerPos.y;

      const hasEllipse = typeof zoneSpec.ellipseRx === 'number' && typeof zoneSpec.ellipseRz === 'number';
      const wrapRadius = Math.max(6, zoneSpec.radius || 16);
      const rx = hasEllipse ? zoneSpec.ellipseRx : wrapRadius;
      const rz = hasEllipse ? zoneSpec.ellipseRz : wrapRadius;
      const zCenter = hasEllipse ? (zoneSpec.zCenter || 0) : 0;

      const avgRadius = (rx + rz) * 0.5;
      const cylinderCenter = hasEllipse
          ? new THREE.Vector3(0, centerPos.y, zCenter)
          : centerPos.clone().sub(forward.clone().multiplyScalar(wrapRadius));

      this.particles.forEach(p => {
          p.isTopEdge = (maxV - p.v2d) <= 1.5;

          const theta = p.u2d / avgRadius;
          const localX = Math.sin(theta) * rx;
          const localZ = Math.cos(theta) * rz;

          const worldPos = cylinderCenter.clone()
              .add(right.clone().multiplyScalar(localX))
              .add(forward.clone().multiplyScalar(localZ));
          worldPos.y = baseY + p.v2d;

          p.x = p.oldX = p.initX = worldPos.x;
          p.y = p.oldY = p.initY = worldPos.y;
          p.z = p.oldZ = p.initZ = worldPos.z;
      });
  }


    buildInternalSprings() {
        this.springs = new Array();
        const edgeSet = new Set();
        const edgeOppositeMap = new Map();

        const addEdge = (i1, i2, oppIdx, stiffnessType) => {
            if (i1 === i2) return;
            const a = Math.min(i1, i2);
            const b = Math.max(i1, i2);
            const key = a + '_' + b;

            if (!edgeSet.has(key)) {
                edgeSet.add(key);
                const p1 = this.particles.at(a);
                const p2 = this.particles.at(b);
                const restLen = Math.hypot(p2.u2d - p1.u2d, p2.v2d - p1.v2d);
                if (restLen > 1e-4) {
                    this.springs.push({ i1: a, i2: b, restLen: restLen, type: stiffnessType });
                }
                if (oppIdx !== -1) edgeOppositeMap.set(key, oppIdx);
            } else if (oppIdx !== -1 && edgeOppositeMap.has(key)) {
                const otherOpp = edgeOppositeMap.get(key);
                if (otherOpp !== oppIdx) {
                    const bKey = Math.min(otherOpp, oppIdx) + '_' + Math.max(otherOpp, oppIdx);
                    if (!edgeSet.has(bKey)) {
                        edgeSet.add(bKey);
                        const p1 = this.particles.at(otherOpp);
                        const p2 = this.particles.at(oppIdx);
                        const restLen = Math.hypot(p2.u2d - p1.u2d, p2.v2d - p1.v2d);
                        if (restLen > 1e-4) {
                            this.springs.push({ i1: otherOpp, i2: oppIdx, restLen: restLen, type: 'bend' });
                        }
                    }
                }
            }
        };

        for (let t = 0; t < this.triangles.length; t += 3) {
            const i0 = this.triangles.at(t);
            const i1 = this.triangles.at(t + 1);
            const i2 = this.triangles.at(t + 2);
            addEdge(i0, i1, i2, 'stretch');
            addEdge(i1, i2, i0, 'stretch');
            addEdge(i2, i0, i1, 'stretch');
        }
    }

    resetToInitialArrangement() {
        this.particles.forEach(p => {
            p.x = p.oldX = p.initX;
            p.y = p.oldY = p.initY;
            p.z = p.oldZ = p.initZ;
        });
        this.syncGeometryFromParticles();
    }

    syncGeometryFromParticles() {
        if (!this.mesh || !this.mesh.geometry) return;
        const posAttr = this.mesh.geometry.getAttribute('position');
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles.at(i);
            posAttr.setXYZ(i, p.x, p.y, p.z);
        }
        posAttr.needsUpdate = true;
        this.mesh.geometry.computeVertexNormals();

        if (this.wireframe && this.wireframe.geometry) {
            this.wireframe.geometry.dispose();
            this.wireframe.geometry = new THREE.WireframeGeometry(this.mesh.geometry);
        }
    }
      // Переключение режима отображения: 'solid' | 'translucent' | 'stress'
  applyRenderMode(mode) {
      if (!this.material) return;
      if (mode === 'stress') {
          this.material.color.setHex(0xffffff);
          this.material.vertexColors = true;
          this.material.transparent = false;
          this.material.opacity = 1.0;
          this.updateStressMapColors();
      } else if (mode === 'translucent') {
          this.material.color.setHex(this.baseColorHex || 0xf8bbd0);
          this.material.vertexColors = false;
          this.material.transparent = true;
          this.material.opacity = 0.52;
      } else {
          this.material.color.setHex(this.baseColorHex || 0xf8bbd0);
          this.material.vertexColors = false;
          this.material.transparent = false;
          this.material.opacity = 1.0;
      }
      this.material.needsUpdate = true;
  }

  // Расчёт относительного растяжения рёбер вокруг каждой вершины -> градиент синий -> зелёный -> жёлтый -> красный
  updateStressMapColors() {
      if (!this.mesh || !this.mesh.geometry) return;
      const colorAttr = this.mesh.geometry.getAttribute('color');
      if (!colorAttr) return;

      const n = this.particles.length;
      const strainSum = new Float32Array(n);
      const strainCount = new Uint16Array(n);

      for (let i = 0; i < this.springs.length; i++) {
          const sp = this.springs.at(i);
          if (sp.type === 'bend') continue;
          const p1 = this.particles.at(sp.i1);
          const p2 = this.particles.at(sp.i2);
          const curLen = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
          const strain = Math.max(0, (curLen - sp.restLen) / (sp.restLen || 1));

          strainSum[sp.i1] += strain;
          strainCount[sp.i1]++;
          strainSum[sp.i2] += strain;
          strainCount[sp.i2]++;
      }

      const tmpColor = new THREE.Color();
      for (let i = 0; i < n; i++) {
          const avgStrain = strainCount[i] > 0 ? (strainSum[i] / strainCount[i]) : 0;
          // Нормируем деформацию: 0% -> 0.0 (синий), 8% -> 0.5 (зелёный), >= 18% -> 1.0 (красный)
          const t = Math.max(0, Math.min(1, avgStrain / 0.18));
          // HSL: от 0.62 (синий) до 0.0 (красный)
          const hue = (1.0 - t) * 0.62;
          tmpColor.setHSL(hue, 0.88, 0.50);
          colorAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
      }
      colorAttr.needsUpdate = true;
  }


    sampleParticleIndicesAlongLocalEdge(localEdgePtsPx, sampleCount = 12) {
        const pxPerCm = (typeof PIXELS_PER_CM !== 'undefined' && PIXELS_PER_CM > 0) ? PIXELS_PER_CM : 10;
        if (!localEdgePtsPx || localEdgePtsPx.length < 2 || this.particles.length === 0) return new Array();

        const cumLen = new Array(localEdgePtsPx.length).fill(0);
        let totalLen = 0;
        for (let i = 1; i < localEdgePtsPx.length; i++) {
            totalLen += Math.hypot(
                localEdgePtsPx.at(i).x - localEdgePtsPx.at(i - 1).x,
                localEdgePtsPx.at(i).y - localEdgePtsPx.at(i - 1).y
            );
            cumLen.splice(i, 1, totalLen);
        }
        if (totalLen < 1e-4) return new Array();

        const matchedIndices = new Array();
        for (let s = 0; s <= sampleCount; s++) {
            const targetDist = (s / sampleCount) * totalLen;
            let segIdx = 0;
            while (segIdx < cumLen.length - 2 && cumLen.at(segIdx + 1) < targetDist) {
                segIdx++;
            }
            const segStart = cumLen.at(segIdx);
            const segEnd = cumLen.at(segIdx + 1);
            const t = (segEnd - segStart) > 1e-6 ? ((targetDist - segStart) / (segEnd - segStart)) : 0;

            const px = localEdgePtsPx.at(segIdx).x + (localEdgePtsPx.at(segIdx + 1).x - localEdgePtsPx.at(segIdx).x) * t;
            const py = localEdgePtsPx.at(segIdx).y + (localEdgePtsPx.at(segIdx + 1).y - localEdgePtsPx.at(segIdx).y) * t;
          const uTarget = ((this.isMirroredInst ? -px : px) / pxPerCm) - (this.centerXCm || 0);
          const vTarget = (-py / pxPerCm) - (this.centerYCm || 0);


            let bestIdx = 0;
            let bestD = Infinity;
            for (let k = 0; k < this.particles.length; k++) {
                const d = Math.hypot(this.particles.at(k).u2d - uTarget, this.particles.at(k).v2d - vTarget);
                if (d < bestD) {
                    bestD = d;
                    bestIdx = k;
                }
            }
            matchedIndices.push(bestIdx);
        }
        return matchedIndices;
    }

    dispose() {
        if (this.mesh && this.mesh.geometry) this.mesh.geometry.dispose();
        if (this.wireframe && this.wireframe.geometry) this.wireframe.geometry.dispose();
        if (this.material) this.material.dispose();
    }
}
