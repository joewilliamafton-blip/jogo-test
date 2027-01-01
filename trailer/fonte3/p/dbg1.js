(async () => {
  const g = __game, H = window.H, p = g.player.ctrl.pos; H.hora(9); g.goto(-24, 181, 0);
  const a = new __PP.People(g, 'davi1').actor({ barba: true }); a.an.w = g.world; const x = -23.5, z = 181.1, Y = g.world.heightAt(x, z); a.c.pos.set(x, Y, z); a.an.plant(a.c, true); const I = g.camera.matrix.clone().identity(); for (let i = 0; i < 5; i++) a.update(1 / 24, I);
  const m = a.mesh; return { Y, pos: a.c.pos.toArray(), root: a.an.rootM.elements.slice(12, 15), mat: m.matrix.elements.slice(12, 15), vis: m.visible, layers: m.layers.mask, par: m.parent === g.scene, head: a.an.head.toArray(), gp0: a.rig.gp[0].toArray(), auto: m.matrixAutoUpdate, wauto: m.matrixWorldAutoUpdate, fc: m.frustumCulled, bs: a.geo.boundingSphere, pl: g.player.mesh?.matrixWorld?.elements?.slice(12, 15), plauto: g.player.mesh?.matrixWorldAutoUpdate };
})()
