import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  buildPaperCutoutFromImage,
  splitArmImageToCanvases,
  type PaperCutoutAssets,
} from '../puppet/paperCutout';
import { computeLimbMeshOffset, type PxPoint } from '../puppet/rigConfig';

export interface ArmElbowConfig {
  side: 'left' | 'right';
  elbowPx: PxPoint;
  capRadiusPx: number;
}

export const ARM_ELBOW_CONFIGS: Record<'tanganKiri' | 'tanganKanan', ArmElbowConfig> = {
  tanganKiri: {
    side: 'left',
    elbowPx: { x: 192, y: 146 },
    capRadiusPx: 44,
  },
  tanganKanan: {
    side: 'right',
    elbowPx: { x: 191, y: 146 },
    capRadiusPx: 44,
  },
};

interface ArticulatedArmMeshProps {
  textureUrl: string;
  widthPx: number;
  heightPx: number;
  pivotPx: PxPoint;
  ppu: number;
  thickness: number;
  armId: 'tanganKiri' | 'tanganKanan';
  elbowGroupRef: (el: THREE.Group | null) => void;
  onTextureReady?: () => void;
}

interface LoadedArmSegments {
  upperAssets: PaperCutoutAssets;
  forearmAssets: PaperCutoutAssets;
}

export function ArticulatedArmMesh({
  textureUrl,
  widthPx,
  heightPx,
  pivotPx,
  ppu,
  thickness,
  armId,
  elbowGroupRef,
  onTextureReady,
}: ArticulatedArmMeshProps) {
  const { gl, invalidate } = useThree();
  const [segments, setSegments] = useState<LoadedArmSegments | null>(null);
  const elbowCfg = ARM_ELBOW_CONFIGS[armId];
  const worldW = widthPx / ppu;
  const worldH = heightPx / ppu;

  const upperOffset = computeLimbMeshOffset(pivotPx, widthPx, heightPx, ppu);
  const forearmOffset = computeLimbMeshOffset(elbowCfg.elbowPx, widthPx, heightPx, ppu);
  const elbowLocalFromShoulder: [number, number, number] = [
    (elbowCfg.elbowPx.x - pivotPx.x) / ppu,
    -(elbowCfg.elbowPx.y - pivotPx.y) / ppu,
    0.012,
  ];

  useEffect(() => {
    let active = true;
    let builtUpper: PaperCutoutAssets | null = null;
    let builtForearm: PaperCutoutAssets | null = null;
    let upperTex: THREE.CanvasTexture | null = null;
    let forearmTex: THREE.CanvasTexture | null = null;
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const { upperCanvas, forearmCanvas } = splitArmImageToCanvases(
        img,
        elbowCfg.side,
        elbowCfg.elbowPx,
        elbowCfg.capRadiusPx
      );

      upperTex = new THREE.CanvasTexture(upperCanvas);
      upperTex.colorSpace = THREE.SRGBColorSpace;
      upperTex.anisotropy = maxAniso;
      upperTex.minFilter = THREE.LinearMipmapLinearFilter;
      upperTex.magFilter = THREE.LinearFilter;
      upperTex.needsUpdate = true;

      forearmTex = new THREE.CanvasTexture(forearmCanvas);
      forearmTex.colorSpace = THREE.SRGBColorSpace;
      forearmTex.anisotropy = maxAniso;
      forearmTex.minFilter = THREE.LinearMipmapLinearFilter;
      forearmTex.magFilter = THREE.LinearFilter;
      forearmTex.needsUpdate = true;

      builtUpper = buildPaperCutoutFromImage(upperCanvas, upperTex, worldW, worldH, thickness);
      builtForearm = buildPaperCutoutFromImage(forearmCanvas, forearmTex, worldW, worldH, thickness);

      setSegments({ upperAssets: builtUpper, forearmAssets: builtForearm });
      onTextureReady?.();
      invalidate();
    };
    img.src = textureUrl;

    return () => {
      active = false;
      upperTex?.dispose();
      forearmTex?.dispose();
      builtUpper?.dispose();
      builtForearm?.dispose();
    };
  }, [
    textureUrl,
    worldW,
    worldH,
    thickness,
    elbowCfg.side,
    elbowCfg.elbowPx.x,
    elbowCfg.elbowPx.y,
    elbowCfg.capRadiusPx,
    gl,
    invalidate,
    onTextureReady,
  ]);

  if (!segments) {
    return null;
  }

  return (
    <group>
      {/* Lengan Atas dari bahu sampai engsel siku */}
      <group position={upperOffset}>
        <mesh>
          <planeGeometry args={[worldW, worldH]} />
          <meshBasicMaterial
            map={segments.upperAssets.colorTexture}
            alphaTest={0.42}
            toneMapped={false}
            color="#ffffff"
          />
        </mesh>
        <mesh geometry={segments.upperAssets.sideWallGeometry}>
          <meshBasicMaterial color="#D6C9B4" toneMapped={false} />
        </mesh>
        <mesh position={[0.018, -0.022, -thickness - 0.004]} renderOrder={2}>
          <planeGeometry
            args={[segments.upperAssets.shadowWidth, segments.upperAssets.shadowHeight]}
          />
          <meshBasicMaterial
            map={segments.upperAssets.dropShadowTexture}
            transparent
            opacity={0.12}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Lengan Bawah & Kepalan Tangan yang menekuk ke dalam pada engsel siku */}
      <group ref={elbowGroupRef} position={elbowLocalFromShoulder}>
        <group position={forearmOffset}>
          <mesh>
            <planeGeometry args={[worldW, worldH]} />
            <meshBasicMaterial
              map={segments.forearmAssets.colorTexture}
              alphaTest={0.42}
              toneMapped={false}
              color="#ffffff"
            />
          </mesh>
          <mesh geometry={segments.forearmAssets.sideWallGeometry}>
            <meshBasicMaterial color="#D6C9B4" toneMapped={false} />
          </mesh>
          <mesh position={[0.014, -0.016, -thickness - 0.004]} renderOrder={2}>
            <planeGeometry
              args={[segments.forearmAssets.shadowWidth, segments.forearmAssets.shadowHeight]}
            />
            <meshBasicMaterial
              map={segments.forearmAssets.dropShadowTexture}
              transparent
              opacity={0.05}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
