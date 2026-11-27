import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { direction, deltaAngle } from './geo.js';

const $ = id => document.getElementById(id);
const video = $('camera'), status = $('status'), error = $('error');
const selection = $('destination');
const state = { mode: 'welcome', selected: 0, fix: null, reading: null, stream: null, watch: null, session: 0, headingOffset:0 };
const demoFix = { latitude: -23.21582, longitude: -46.89167, accuracy: 0, timestamp: 0 };
let points = [], renderer, scene, camera, pin;
let demoHeading = 0, demoPitch = 0, pointer = null, previousFrame = 0;
let absoluteSeen = false, sensorDenied = false;
const orientation = new THREE.Quaternion();
const rotation = new THREE.Euler();
const screenCorrection = new THREE.Quaternion();
const screenAxis = new THREE.Vector3(0, 0, 1);
const rearCamera = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5));
const northCorrection = new THREE.Quaternion();
const worldUp = new THREE.Vector3(0,1,0);
const targetVector = new THREE.Vector3(), projected = new THREE.Vector3();
const forward = new THREE.Vector3();

function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}
function cleanup() {
  state.session++;
  if (state.watch !== null) navigator.geolocation.clearWatch(state.watch);
  state.watch = null;
  state.stream?.getTracks().forEach(track => track.stop());
  state.stream = null;
  video.srcObject = null;
  window.removeEventListener('deviceorientationabsolute', sensor);
  window.removeEventListener('deviceorientation', sensor);
  state.fix = null;
  state.reading = null;
  state.headingOffset = 0;
  absoluteSeen = false;
}
function mode(name) {
  state.mode = name;
  document.body.className = name;
  $('controls').hidden = name === 'welcome';
  $('demoNotice').hidden = name !== 'demo';
  $('demoControl').hidden = name !== 'demo';
  $('calibration').hidden = name !== 'live';
  $('calibration').open = false;
  $('mode').textContent = name === 'live' ? 'CÂMERA' : name === 'demo' ? 'DEMO' : 'WEB';
  $('label').hidden = true;
  if (pin) pin.visible = false;
}
function choose(index) {
  state.selected = (index + points.length) % points.length;
  selection.value = String(state.selected);
  if (state.mode === 'demo') {
    demoHeading = direction(demoFix.latitude, demoFix.longitude, points[state.selected]).bearing;
    $('heading').value = '0';
  }
}
function sensor(event) {
  const ios = Number.isFinite(event.webkitCompassHeading);
  if (!ios && event.absolute !== true) return;
  if (event.type === 'deviceorientationabsolute') absoluteSeen = true;
  if (!ios && absoluteSeen && event.type !== 'deviceorientationabsolute') return;
  if (![event.beta, event.gamma].every(Number.isFinite)) return;
  if (ios && Number.isFinite(event.webkitCompassAccuracy) && event.webkitCompassAccuracy < 0) return;
  const alpha = ios ? 360 - event.webkitCompassHeading : event.alpha;
  if (!Number.isFinite(alpha)) return;
  const rad = THREE.MathUtils.degToRad;
  rotation.set(rad(event.beta), rad(alpha), -rad(event.gamma), 'YXZ');
  orientation.setFromEuler(rotation).multiply(rearCamera);
  const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
  screenCorrection.setFromAxisAngle(screenAxis, -rad(angle));
  orientation.multiply(screenCorrection);
  state.reading = { quaternion: orientation.clone(), timestamp: performance.now() };
}

async function start() {
  if (!window.isSecureContext) { showError('Abra este endereço com HTTPS para autorizar a câmera e a localização.'); return; }
  if (!navigator.mediaDevices?.getUserMedia || !navigator.geolocation) {
    showError('Use Safari no iPhone ou Chrome no Android com acesso à câmera e à localização.'); return;
  }
  cleanup();
  const session = state.session;
  showError('');
  $('start').disabled = true;
  $('start').textContent = 'Solicitando permissões…';
  // iOS requires this call to happen directly inside the button's user gesture.
  let permission;
  try {
    permission = typeof window.DeviceOrientationEvent?.requestPermission === 'function'
      ? window.DeviceOrientationEvent.requestPermission(true) : Promise.resolve('granted');
  } catch (exception) { permission = Promise.reject(exception); }
  let activeStream;
  try {
    const granted = await permission;
    if (state.session !== session) return;
    sensorDenied = granted !== 'granted';
    if (sensorDenied) throw new Error('Permita o acesso à orientação para posicionar os pinos. No Safari, recarregue a página para tentar novamente.');
    activeStream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    if (state.session !== session) { activeStream.getTracks().forEach(t => t.stop()); return; }
    state.stream = activeStream;
    video.srcObject = activeStream;
    await video.play();
    if (state.session !== session) return;
    mode('live');
    window.addEventListener('deviceorientationabsolute', sensor);
    window.addEventListener('deviceorientation', sensor);
    status.textContent = 'Aguardando localização exata e bússola…';
    state.watch = navigator.geolocation.watchPosition(position => {
      if (state.session !== session) return;
      state.fix = { ...position.coords.toJSON?.(), latitude: position.coords.latitude,
        longitude: position.coords.longitude, accuracy: position.coords.accuracy, timestamp: position.timestamp };
      showError('');
    }, exception => {
      if (state.session !== session) return;
      state.fix = null;
      showError(exception.code === 1
        ? 'Permita localização exata nas configurações deste site e tente novamente.'
        : 'O GPS não conseguiu obter a localização. Vá a uma área aberta e aguarde.');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 });
  } catch (exception) {
    activeStream?.getTracks().forEach(t => t.stop());
    if (state.session !== session) return;
    cleanup();
    mode('welcome');
    const denied = ['NotAllowedError', 'PermissionDeniedError'].includes(exception.name);
    showError(denied ? 'Autorize câmera e sensores nas configurações do site e tente novamente.' : exception.message);
  } finally {
    if (state.mode === 'welcome') { $('start').disabled = false; $('start').textContent = 'Abrir câmera'; }
  }
}
function startDemo() {
  cleanup();
  mode('demo');
  showError('');
  demoPitch = 0;
  choose(state.selected);
}
function exit() {
  cleanup();
  mode('welcome');
  showError('');
  $('start').disabled = false;
  $('start').textContent = 'Abrir câmera';
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
function render(now) {
  requestAnimationFrame(render);
  const dt = Math.min(.1, (now - previousFrame) / 1000);
  previousFrame = now;
  if (!pin) return;
  pin.visible = false;
  $('label').hidden = true;
  if (state.mode === 'welcome') { renderer.render(scene, camera); return; }
  const demo = state.mode === 'demo';
  const fix = demo ? demoFix : state.fix;
  let ready = true;
  if (!demo) {
    if (!state.stream?.getVideoTracks().some(t => t.readyState === 'live')) {
      status.textContent = 'Câmera interrompida. Volte ao início e abra novamente.'; ready = false;
    } else if (!fix || Date.now() - fix.timestamp > 25000) {
      status.textContent = 'Aguardando uma localização atual…'; ready = false;
    } else if (fix.accuracy > 40) {
      status.textContent = 'GPS com ±' + Math.round(fix.accuracy) + ' m. Aguarde em área aberta.'; ready = false;
    } else if (!state.reading || now - state.reading.timestamp > 5000) {
      status.textContent = 'Aguardando bússola. Permita orientação e mova o celular.'; ready = false;
    }
  }
  if (ready) {
    if (demo) camera.quaternion.setFromEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(demoPitch), THREE.MathUtils.degToRad(-demoHeading), 0, 'YXZ'));
    else {
      northCorrection.setFromAxisAngle(worldUp, THREE.MathUtils.degToRad(-state.headingOffset));
      orientation.copy(state.reading.quaternion).premultiply(northCorrection);
      camera.quaternion.slerp(orientation, 1 - Math.exp(-12 * dt));
    }
    const target = direction(fix.latitude, fix.longitude, points[state.selected]);
    const distance = Math.max(12, Math.min(350, target.distance));
    const bearing = THREE.MathUtils.degToRad(target.bearing);
    targetVector.set(Math.sin(bearing) * distance, 0, -Math.cos(bearing) * distance);
    pin.position.copy(targetVector);
    pin.lookAt(0, 0, 0);
    pin.scale.setScalar(distance * .11);
    pin.visible = target.distance >= 3 && target.distance <= 850;
    camera.updateMatrixWorld();
    projected.copy(pin.position).add(new THREE.Vector3(0, distance * .125, 0)).project(camera);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const heading = (THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) + 360) % 360;
    const delta = deltaAngle(heading, target.bearing);
    let message = Math.abs(delta) < 13 ? 'Aponte para o prédio' : delta < 0 ? 'Vire à esquerda' : 'Vire à direita';
    if (target.distance > 850) message = 'Fora do campus · ' + (target.distance / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km';
    else if (target.distance < 3) message = 'Você chegou ao ponto.';
    else message = Math.round(target.distance) + ' m · ' + message;
    status.textContent = demo ? 'Distância simulada · ' + Math.round(target.distance) + ' m' : message;
    const x = (projected.x + 1) * innerWidth / 2, y = (1 - projected.y) * innerHeight / 2;
    const bottom = $('controls').getBoundingClientRect().top;
    if (pin.visible && Math.abs(delta) < 85 && projected.z < 1 && projected.z > -1 &&
        x > 40 && x < innerWidth - 40 && y > 140 && y < bottom) {
      $('label').hidden = false;
      $('label').textContent = points[state.selected].name;
      $('label').style.left = Math.max(100, Math.min(innerWidth - 100, x)) + 'px';
      $('label').style.top = y + 'px';
    }
  }
  renderer.render(scene, camera);
}

async function initialize() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0, 0);
    $('scene').appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, .1, 550);
    scene.add(new THREE.HemisphereLight(0xe5f3ff, 0x29313d, 2.3));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(-3, 5, 5); scene.add(sun);
    const response = await fetch('./assets/pontos.json');
    if (!response.ok) throw new Error('Não foi possível carregar os destinos.');
    points = (await response.json()).points;
    const model = await new FBXLoader().loadAsync('./assets/map_pin.fbx');
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    model.scale.multiplyScalar(1 / size.y);
    model.position.set(-center.x / size.y, -bounds.min.y / size.y, -center.z / size.y);
    const material = new THREE.MeshStandardMaterial({ color: 0xed4055, roughness: .33, metalness: .13, side: THREE.DoubleSide });
    model.traverse(child => { if (child.isMesh) child.material = material; });
    pin = new THREE.Group(); pin.add(model); pin.visible = false; scene.add(pin);
    points.forEach((point, index) => selection.add(new Option(point.name, String(index))));
    selection.onchange = () => choose(Number(selection.value));
    $('previous').onclick = () => choose(state.selected - 1);
    $('next').onclick = () => choose(state.selected + 1);
    $('start').onclick = start; $('demo').onclick = startDemo; $('exit').onclick = exit;
    $('align').onclick = () => {
      const fix = state.fix;
      if (!fix || Date.now()-fix.timestamp>25000 || fix.accuracy>40 || !state.reading || performance.now()-state.reading.timestamp>5000) {
        showError('Aguarde uma localização precisa e a leitura da bússola antes de alinhar.'); return;
      }
      const target = direction(fix.latitude,fix.longitude,points[state.selected]);
      if(target.distance<3 || target.distance>850) {
        showError('Faça o alinhamento no campus, apontando para um prédio visível.'); return;
      }
      forward.set(0,0,-1).applyQuaternion(state.reading.quaternion);
      const current=(THREE.MathUtils.radToDeg(Math.atan2(forward.x,-forward.z))+360)%360;
      state.headingOffset=deltaAngle(current,target.bearing);
      $('calibration').open=false;
      showError('');
    };
    $('heading').oninput = () => { demoHeading = direction(demoFix.latitude, demoFix.longitude, points[state.selected]).bearing + Number($('heading').value); };
    window.addEventListener('resize', resize);
    window.addEventListener('pagehide', cleanup);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.mode === 'live') exit();
    });
    window.addEventListener('keydown', event => {
      if (state.mode !== 'demo' || ['SELECT','INPUT'].includes(event.target.tagName)) return;
      const digit = Number(event.key) - 1;
      if (digit >= 0 && digit < points.length) choose(digit);
      if (event.key === 'ArrowLeft') demoHeading -= 5;
      if (event.key === 'ArrowRight') demoHeading += 5;
    });
    window.addEventListener('pointerdown', event => {
      if (state.mode === 'demo' && !event.target.closest('button,select,input,header,#controls'))
        pointer = { x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointermove', event => {
      if (!pointer || state.mode !== 'demo') return;
      demoHeading -= (event.clientX - pointer.x) * .25;
      demoPitch = Math.max(-40, Math.min(40, demoPitch - (event.clientY - pointer.y) * .15));
      pointer = { x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointerup', () => { pointer = null; });
    resize();
    $('start').disabled = false; $('start').textContent = 'Abrir câmera'; $('demo').disabled = false;
    requestAnimationFrame(render);
  } catch (exception) {
    showError('Não foi possível iniciar o 3D. Recarregue em um navegador com WebGL. ' + exception.message);
    console.error(exception);
  }
}
initialize();
