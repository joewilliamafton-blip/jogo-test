// Câmera de cena: posiciona, mira e define o campo de visão sem depender do quadro anterior.
import { Matrix4, Vector3, Quaternion } from 'three';

const _m = new Matrix4(), _p = new Vector3(), _t = new Vector3(), _up = new Vector3(0, 1, 0), _q = new Quaternion(), _z = new Vector3(0, 0, 1);
export function frameShot(cam, p, t, fov = 50, roll = 0, near = 0.12) {
  _p.fromArray(p);
  _m.lookAt(_p, _t.fromArray(t), _up);
  cam.position.copy(_p);
  cam.quaternion.setFromRotationMatrix(_m);
  if (roll) cam.quaternion.multiply(_q.setFromAxisAngle(_z, roll));
  if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== near) {
    cam.fov = fov;
    cam.near = near;
    cam.updateProjectionMatrix();
  }
}
export const ease = (t) => t * t * (3 - 2 * t);
export const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
