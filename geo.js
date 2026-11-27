export function direction(latitude, longitude, point) {
  const rad = Math.PI / 180;
  const first = latitude * rad, second = point.latitude * rad;
  const delta = (point.longitude - longitude) * rad;
  const h = Math.sin((second - first) / 2) ** 2 +
    Math.cos(first) * Math.cos(second) * Math.sin(delta / 2) ** 2;
  return {
    distance: 12742017.6 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h)))),
    bearing: (Math.atan2(Math.sin(delta) * Math.cos(second),
      Math.cos(first) * Math.sin(second) - Math.sin(first) * Math.cos(second) * Math.cos(delta)) / rad + 360) % 360
  };
}
export function deltaAngle(first, second) {
  return ((second - first + 540) % 360) - 180;
}
