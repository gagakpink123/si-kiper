import { ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  buildPaperCutoutFromImage,
  type PaperCutoutAssets,
} from '../puppet/paperCutout';

interface PaperPartMeshProps {
  textureUrl: string;
  widthWorld: number;
  heightWorld: number;
  thickness: number;
  position?: [number, number, number];
  shadowOpacity?: number;
  onPartPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPartHover?: (hovered: boolean) => void;
  onTextureReady?: () => void;
}

export function PaperPartMesh({
  textureUrl,
  widthWorld,
  heightWorld,
  thickness,
  position = [0, 0, 0],
  shadowOpacity = 0.16,
  onPartPointerDown,
  onPartHover,
  onTextureReady,
}: PaperPartMeshProps) {
  const { gl, invalidate } = useThree();
  const [assets, setAssets] = useState<PaperCutoutAssets | null>(null);

  useEffect(() => {
    let active = true;
    let built: PaperCutoutAssets | null = null;
    const loader = new THREE.TextureLoader();

    const tex = loader.load(
      textureUrl,
      (loadedTex) => {
        if (!active) {
          loadedTex.dispose();
          return;
        }
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
        loadedTex.magFilter = THREE.LinearFilter;
        loadedTex.needsUpdate = true;

        const img = loadedTex.image as HTMLImageElement | undefined;
        if (img) {
          built = buildPaperCutoutFromImage(
            img,
            loadedTex,
            widthWorld,
            heightWorld,
            thickness
          );
          setAssets(built);
          onTextureReady?.();
          invalidate();
        }
      },
      undefined,
      (err) => {
        console.error(`Failed to load puppet texture: ${textureUrl}`, err);
      }
    );

    return () => {
      active = false;
      tex.dispose();
      built?.dispose();
    };
  }, [textureUrl, widthWorld, heightWorld, thickness, gl, invalidate, onTextureReady]);

  if (!assets) {
    return null;
  }

  return (
    <group position={position}>
      {/* Tekstur & warna asli file PNG apa adanya tanpa filter pencahayaan */}
      <mesh
        onPointerDown={onPartPointerDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          onPartHover?.(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onPartHover?.(false);
        }}
      >
        <planeGeometry args={[widthWorld, heightWorld]} />
        <meshBasicMaterial
          map={assets.colorTexture}
          alphaTest={0.42}
          toneMapped={false}
          color="#ffffff"
        />
      </mesh>

      {/* Pinggiran potongan kertas tipis tanpa distorsi warna */}
      <mesh geometry={assets.sideWallGeometry}>
        <meshBasicMaterial color="#D6C9B4" toneMapped={false} />
      </mesh>

      {/* Bayangan lembut tipis antar lapisan yang bertumpuk */}
      {shadowOpacity > 0 && (
        <mesh position={[0.018, -0.022, -thickness - 0.004]} renderOrder={2}>
          <planeGeometry args={[assets.shadowWidth, assets.shadowHeight]} />
          <meshBasicMaterial
            map={assets.dropShadowTexture}
            transparent
            opacity={shadowOpacity}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
