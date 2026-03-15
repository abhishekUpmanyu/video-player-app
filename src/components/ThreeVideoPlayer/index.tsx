import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import Hls from 'hls.js';
import { usePlayer } from '@/store/PlayerContext';
import './index.css';

interface ThreeVideoPlayerProps {
  videoUrl: string;
  backgroundUrl: string;
}

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D map;
  uniform float rounding;
  uniform vec2 u_planeSize; 
  varying vec2 vUv;

  void main() {
    vec4 texColor = texture2D(map, vUv);
    
    vec2 halfSize = u_planeSize / 2.0;
    vec2 pixelPos = (vUv - 0.5) * u_planeSize;
    
    float maxRadius = min(halfSize.x, halfSize.y);
    float currentRadius = rounding * maxRadius;
    
    vec2 d = abs(pixelPos) - halfSize + currentRadius;
    float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - currentRadius;
    
    float alpha = 1.0 - smoothstep(0.0, 1.5, dist);
    
    gl_FragColor = vec4(texColor.rgb, texColor.a * alpha);
  }
`;

export const ThreeVideoPlayer: React.FC<ThreeVideoPlayerProps> = ({ videoUrl, backgroundUrl }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);

  const { videoRef, padding, rounding, setIsPlaying, setCurrentTime, setDuration } = usePlayer();

  const TARGET_ASPECT = 16 / 9;

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = '';

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);

    // CRITICAL DIV STYLE FIX: 
    // We force the canvas to act like a responsive image. It will take up the 
    // whole container, but 'object-fit: contain' perfectly letterboxes the internal WebGL buffer.
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.objectFit = 'contain';
    renderer.domElement.style.display = 'block';

    rendererRef.current = renderer;
    containerRef.current.appendChild(renderer.domElement);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(backgroundUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      scene.background = texture;
      window.dispatchEvent(new Event('resize'));
    });

    const video = document.createElement('video');
    video.style.position = 'absolute';
    video.style.opacity = '0';
    video.style.pointerEvents = 'none';
    video.style.width = '1px';
    video.style.height = '1px';

    let hls: Hls | null = null;

    if (videoUrl.endsWith('.m3u8')) {
      if (Hls.isSupported()) {
        hls = new Hls({ maxBufferLength: 30, maxMaxBufferLength: 60 });
        hls.loadSource(videoUrl);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = videoUrl;
      }
    } else {
      video.src = videoUrl;
    }

    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.loop = false;

    containerRef.current.appendChild(video);
    localVideoRef.current = video;

    if (videoRef) {
      (videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = video;
    }

    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.colorSpace = THREE.SRGBColorSpace;
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;

    video.addEventListener('loadeddata', () => {
      setDuration(video.duration);
      video.currentTime = 0.001;
      videoTexture.needsUpdate = true;
      window.dispatchEvent(new Event('resize'));
    });

    video.addEventListener('play', () => setIsPlaying(true));
    video.addEventListener('pause', () => setIsPlaying(false));

    if (!videoUrl.endsWith('.m3u8') || !Hls.isSupported()) video.load();

    const videoUniforms = {
      map: { value: videoTexture },
      rounding: { value: 0.0 },
      u_planeSize: { value: new THREE.Vector2(1920, 1080) } // Temporary default
    };

    const videoMaterial = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: videoUniforms,
      transparent: true,
      side: THREE.DoubleSide
    });

    const videoGeometry = new THREE.PlaneGeometry(2, 2);
    const videoMesh = new THREE.Mesh(videoGeometry, videoMaterial);
    meshRef.current = videoMesh;
    scene.add(videoMesh);

    let animationFrameId: number;
    let lastTimeUpdate = -1;

    const render = () => {
      renderer.render(scene, camera);
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        if (Math.abs(video.currentTime - lastTimeUpdate) > 0.03) {
          setCurrentTime(video.currentTime);
          lastTimeUpdate = video.currentTime;
        }
      }
      animationFrameId = requestAnimationFrame(render);
    };
    render();

    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);

    return () => {
      cancelAnimationFrame(animationFrameId);
      video.pause();
      if (hls) hls.destroy();
      else video.removeAttribute('src');

      if (containerRef.current) containerRef.current.innerHTML = '';
      if (scene.background instanceof THREE.Texture) scene.background.dispose();

      renderer.dispose();
      videoTexture.dispose();
      videoGeometry.dispose();
      videoMaterial.dispose();
    };
  }, [backgroundUrl, videoUrl]);

  useEffect(() => {
    const handleUpdate = () => {
      if (!containerRef.current || !meshRef.current || !rendererRef.current || !localVideoRef.current || !sceneRef.current) return;

      const containerWidth = containerRef.current.clientWidth;
      const containerHeight = containerRef.current.clientHeight;

      if (containerWidth === 0 || containerHeight === 0) return;

      const containerAspect = containerWidth / containerHeight;

      let canvasWidth, canvasHeight;

      // Calculate the highest resolution 16:9 internal WebGL buffer that fits the container.
      if (containerAspect > TARGET_ASPECT) {
        canvasHeight = containerHeight;
        canvasWidth = containerHeight * TARGET_ASPECT;
      } else {
        canvasWidth = containerWidth;
        canvasHeight = containerWidth / TARGET_ASPECT;
      }

      // CRITICAL LOGIC FIX: 
      // The 'false' parameter tells Three.js to update the internal WebGL pixels, 
      // but completely ignore the CSS styles. This allows 'object-fit' to do its job without interference.
      rendererRef.current.setSize(canvasWidth, canvasHeight, false);

      // The internal math is now safely locked to a perfect 16:9 box forever
      const canvasAspect = TARGET_ASPECT;

      const bgTexture = sceneRef.current.background;
      if (bgTexture instanceof THREE.Texture && bgTexture.image) {
        const image = bgTexture.image as HTMLImageElement;
        const imgAspect = image.width / image.height;
        let scaleX = 1;
        let scaleY = 1;

        if (canvasAspect > imgAspect) {
          scaleY = imgAspect / canvasAspect;
        } else {
          scaleX = canvasAspect / imgAspect;
        }

        bgTexture.matrixAutoUpdate = false;
        bgTexture.matrix.identity()
          .translate(-0.5, -0.5)
          .scale(scaleX, scaleY)
          .translate(0.5, 0.5);
      }

      const videoWidth = localVideoRef.current.videoWidth || 16;
      const videoHeight = localVideoRef.current.videoHeight || 9;
      const videoAspect = videoWidth / videoHeight;

      let planeScaleX = 1;
      let planeScaleY = 1;

      if (canvasAspect > videoAspect) {
        planeScaleX = videoAspect / canvasAspect;
        planeScaleY = 1;
      } else {
        planeScaleX = 1;
        planeScaleY = canvasAspect / videoAspect;
      }

      const safePadding = padding || 0;
      const paddingScale = 1.0 - (safePadding / 200.0);
      planeScaleX *= paddingScale;
      planeScaleY *= paddingScale;

      meshRef.current.scale.set(planeScaleX, planeScaleY, 1);

      const currentPlaneWidth = planeScaleX * canvasWidth;
      const currentPlaneHeight = planeScaleY * canvasHeight;

      const safeRounding = rounding || 0;
      const material = meshRef.current.material as THREE.ShaderMaterial;
      material.uniforms.rounding.value = safeRounding / 100.0;
      material.uniforms.u_planeSize.value.set(currentPlaneWidth, currentPlaneHeight);
    };

    handleUpdate();
    window.addEventListener('resize', handleUpdate);

    const currentVideo = localVideoRef.current;
    if (currentVideo) currentVideo.addEventListener('loadedmetadata', handleUpdate);

    return () => {
      window.removeEventListener('resize', handleUpdate);
      if (currentVideo) currentVideo.removeEventListener('loadedmetadata', handleUpdate);
    };
  }, [padding, rounding]);

  return (
    <div
      className="three-video-container"
      ref={containerRef}
    >
    </div>
  );
};