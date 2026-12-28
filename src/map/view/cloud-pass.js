// วาดเนื้อเมฆ (เนบิวลาที่ใหญ่บนจอ) แยกที่ความละเอียดต่ำลง แล้วขยายกลับมาซ้อนในฉาก
// เมฆนุ่มอยู่แล้วจึงแทบไม่เห็นต่าง แต่งานของการ์ดจอลดตามพื้นที่: สเกล 0.5 = วาดแค่ 1 ใน 4
// ดาว ป้าย และส่วนอื่นยังคมเต็มความละเอียด
import * as THREE from "three";

const LAYER = 1; // mesh ของเมฆที่วาดแยก (กล้องปกติเห็นแค่ชั้น 0)

export function createCloudPass(renderer, scene, camera) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); // rgb = แสง, a = ความใส
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: rt.texture } },
    vertexShader: `varying vec2 q; void main(){ q = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 q; void main(){ gl_FragColor = texture2D(map, q);
      #include <colorspace_fragment>
    }`,
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, // เหมือนเมฆวาดตรง
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const geo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  quad.renderOrder = 3; // ลำดับเดิมของเมฆ
  quad.visible = false;
  scene.add(quad);
  const old = new THREE.Color();

  // clouds = [{ mesh, big }], w/h = ขนาดจอเป็น px จริง
  function render(clouds, w, h, scale) {
    quad.visible = false;
    let any = false;
    for (const c of clouds) {
      if (!c.mesh) continue; // ยังไม่ได้สร้าง
      const on = c.big && c.mesh.parent.visible;
      c.mesh.layers.set(on ? LAYER : 0);
      // แผ่นแยก: ช่อง a เก็บความใสสะสม (a × T); วาดตรง: ไม่แตะ a
      c.mesh.material.blendDstAlpha = on ? THREE.SrcAlphaFactor : THREE.OneFactor;
      any ||= on;
    }
    if (!any) return;
    const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
    if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    const bg = scene.background, a = renderer.getClearAlpha();
    renderer.getClearColor(old);
    scene.background = null;
    renderer.setClearColor(0x000000, 1); // ไม่มีเมฆ = ใสหมด
    renderer.setRenderTarget(rt);
    camera.layers.set(LAYER);
    renderer.clear();
    renderer.render(scene, camera);
    camera.layers.set(0);
    renderer.setRenderTarget(null);
    renderer.setClearColor(old, a);
    scene.background = bg;
    quad.visible = true;
  }
  return { render, dispose() { rt.dispose(); mat.dispose(); geo.dispose(); } };
}
