import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture, OrbitControls } from "@react-three/drei";
import { useRef, useEffect } from "react";
import * as THREE from "three";

function Earth({ active }: { active: boolean }) {
  const [map, clouds] = useTexture(["/color.webp", "/clouds.webp"]);
  const ref = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(invalidate, 1000 / 25);
    return () => clearInterval(timer);
  }, [active, invalidate]);
  useFrame(({ pointer }, dt) => {
    if (!active || !ref.current) return;
    ref.current.rotation.y += Math.min(dt, 0.05) * 0.026;
    ref.current.rotation.x +=
      (0.51 - pointer.y * 0.04 - ref.current.rotation.x) * 0.08;
  });
  return (
    <>
      <mesh ref={ref} rotation={[0.51, -1.86, 0.17]}>
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          uniforms={{ earth: { value: map }, clouds: { value: clouds } }}
          vertexShader={`varying vec2 vUv;varying vec3 n;
 void main(){vUv=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`uniform sampler2D earth;uniform sampler2D clouds;
 varying vec2 vUv;varying vec3 n;
 void main(){
 vec3 N=normalize(n);
 float d=dot(N,normalize(vec3(-.54,.84,.29)));
 float edge=pow(1.-max(0.,N.z),3.);
 vec3 base=texture2D(earth,vUv).rgb;
 float water=1.-smoothstep(.045,.16,base.g);
 base=mix(base*vec3(1.05,1.18,1.1),vec3(.035,.145,.23)+base*.48,water);
 float c=texture2D(clouds,vUv).r;
 vec3 col=mix(base,vec3(.99),clamp(c*1.32,0.,1.));
 col*=.085+1.12*smoothstep(-.34,.85,d);
 col+=vec3(.14,.38,.56)*edge*smoothstep(-.65,.4,d);
 col+=vec3(.44,.72,.92)*pow(edge,4.)*smoothstep(-.1,.7,d);
 gl_FragColor=vec4(col,1.);
 }`}
        />
      </mesh>
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping={active}
        rotateSpeed={0.45}
      />
    </>
  );
}
export default function Globe({ active }: { active: boolean }) {
  return (
    <Canvas
      frameloop="demand"
      orthographic
      camera={{ position: [0, 0, 800], near: 0.1, far: 2000 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
    >
      <Fit active={active} />
    </Canvas>
  );
}
function Fit({ active }: { active: boolean }) {
  const size = useThree((s) => s.size);
  return (
    <group scale={size.width / 2}>
      <Earth active={active} />
    </group>
  );
}
