import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as T from 'three'
import { random } from '../engine/galaxy'

const vert = `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vP;
  void main(){
    vUv=uv;
    vN=normalMatrix*normal;
    vP=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const globe = `
  varying vec2 vUv;
  varying vec3 vN;
  uniform sampler2D surface;
  uniform float moon;
  void main(){
    vec3 n=normalize(vN);
    vec3 sun=normalize(vec3(-.68,.78,-.43));
    float day=dot(n,sun);
    float rim=1.-max(0.,n.z);
    vec2 uv=vUv;
    vec3 land=texture2D(surface,uv).rgb;
    float height=dot(land,vec3(.27,.57,.16));
    float shade=smoothstep(-.18,.35,day);
    vec3 blue=vec3(.27,.59,1.);
    vec3 ice=mix(land,vec3(height),.39)*vec3(.88,1.03,1.17);
    vec3 ground=mix(ice,vec3(.95,.92,.88)*height,moon);
    float ocean=1.-smoothstep(.15,.52,height);
    float spec=pow(max(dot(reflect(-sun,n),vec3(0.,0.,1.)),0.),24.);
    vec3 color=vec3(.006,.013,.03)+ground*(.033+shade*(.15+.84*max(0.,day)));
    color+=vec3(.95,.95,.97)*spec*ocean*.52;
    color+=blue*(1.-moon)*(.28*pow(rim,2.)+.72*pow(rim,5.))*(shade+.12);
    color+=vec3(.74,.9,1.)*pow(rim,8.)*max(0.,day+.1);
    gl_FragColor=vec4(color,1.);
  }
`
const rings = `
  varying vec3 vP;
  float hash(float n){return fract(sin(n*17.895)*14785.41);}
  void main(){
    float r=length(vP.xy);
    float dust=hash(floor(r*940.));
    float bands=.55+.16*sin(67.*r)+.14*sin(171.*r)+.09*cos(390.*r);
    float opacity=.018+.075*smoothstep(1.18,1.42,r);
    opacity+=.27*smoothstep(1.35,1.59,r)*(1.-smoothstep(1.63,1.69,r));
    opacity+=.49*smoothstep(1.72,1.74,r)*(1.-smoothstep(1.81,1.92,r));
    opacity+=.22*smoothstep(1.94,1.95,r)*(1.-smoothstep(1.98,2.13,r));
    opacity*=1.-smoothstep(2.08,2.34,r);
    opacity+=.25*(1.-smoothstep(.001,.007,abs(r-2.21)));
    float penumbra=1.-smoothstep(.1,1.5,vP.x)*.81;
    vec3 col=mix(vec3(.38,.56,.74),vec3(1.,.95,.87),bands)*penumbra;
    gl_FragColor=vec4(col,opacity*(bands+.51*dust));
  }
`
const atmosphere = `
  varying vec3 vP;
  void main(){
    vec2 p=vP.xy;
    float r=length(p);
    float d=max(0.,r-1.);
    float light=pow(max(0.,dot(normalize(p),vec2(-.657,.754))),3.);
    float glow=(.55*exp(-d*54.)+.23*exp(-d*10.)+.08*exp(-d*4.))*(.11+light);
    vec2 f=p-vec2(-.657,.754)*1.003;
    float flare=.012/(length(f)+.009)+.21*exp(-abs(f.y)*195.)*exp(-abs(f.x)*3.);
    vec3 rgb=vec3(.15,.54,1.)*glow+vec3(.72,.87,1.)*flare;
    float alpha=clamp(max(max(rgb.r,rgb.g),rgb.b),.0001,1.);
    gl_FragColor=vec4(rgb/alpha,alpha*(1.-smoothstep(1.55,1.92,r)));
  }
`
function Planet() {
  const tex = useLoader(T.TextureLoader, './ocean.png')
  const sphere = useRef<T.Mesh>(null!)
  const system = useRef<T.Group>(null!)
  const ring = useRef<T.Mesh>(null!)
  const { width: w, height: h } = useThree((s) => s.size)
  const portrait = w / h < 1
  const radius = portrait ? Math.min(w * 0.35, h * 0.23) : Math.min(h * 0.337, w * 0.215)
  const uniforms = useMemo(() => ({ surface: { value: tex }, moon: { value: 0 } }), [tex])
  const satellite = useMemo(() => ({ surface: { value: tex }, moon: { value: 1 } }), [tex])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    system.current.position.set(
      (portrait ? 0.16 : 0.236) * w + 5 * Math.sin(t * 0.09),
      (portrait ? 0.239 : 0.028) * h + 4 * Math.cos(t * 0.107),
      0,
    )
    sphere.current.rotation.y = 0.2 + t * 0.012
    ring.current.rotation.x = -1.368 + 0.016 * Math.sin(t * 0.1)
  })
  return (
    <group scale={radius} ref={system}>
      <mesh position={[0, 0, -1]}>
        <planeGeometry args={[4, 4]} />
        <shaderMaterial vertexShader={vert} fragmentShader={atmosphere} transparent depthWrite={false} />
      </mesh>
      <mesh ref={sphere} rotation={[0.15, 0, 0.32, 'ZXY']}>
        <sphereGeometry args={[1, 112, 84]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={globe} />
      </mesh>
      <group rotation-z={0.32}>
        <mesh ref={ring} renderOrder={2}>
          <ringGeometry args={[1.12, 2.34, 320]} />
          <shaderMaterial
            vertexShader={vert}
            fragmentShader={rings}
            transparent
            side={T.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
      <mesh position={[-1.41, 0.51, 1.3]} scale={0.102}>
        <sphereGeometry args={[1, 48, 36]} />
        <shaderMaterial uniforms={satellite} vertexShader={vert} fragmentShader={globe} />
      </mesh>
      <mesh position={[0.91, -0.89, 1.7]} scale={0.047}>
        <sphereGeometry args={[1, 40, 30]} />
        <shaderMaterial uniforms={satellite} vertexShader={vert} fragmentShader={globe} />
      </mesh>
    </group>
  )
}

function Stardust({ quality, seed }: { quality: number; seed: number }) {
  const mat = useRef<T.ShaderMaterial>(null!)
  const { width, height } = useThree((s) => s.size)
  const points = useMemo(() => {
    const gen = { rng: seed }
    const data = new Float32Array([3400, 5200, 8200][quality] * 3)
    for (let i = 0; i < data.length; i++) data[i] = random(gen) - 0.5
    return data
  }, [quality, seed])
  const uniforms = useMemo(() => ({ time: { value: 0 }, ratio: { value: 1 } }), [])
  useFrame(({ clock, gl }) => {
    mat.current.uniforms.time.value = clock.elapsedTime
    mat.current.uniforms.ratio.value = gl.getPixelRatio()
  })
  return (
    <points scale={[width * 1.12, height * 1.12, 1]} position-z={-800} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        transparent
        uniforms={uniforms}
        depthWrite={false}
        blending={T.AdditiveBlending}
        vertexShader={`
      uniform float time,ratio;
      varying float lum;
      void main(){
        vec3 p=position;
        float a=p.z+.5;
        p.x+=.024*sin(time*.052+a*3.);
        p.y+=.028*sin(time*.073+a);
        lum=(.15+.13*sin(time*(.5+a)+a*130.))*(.5+pow(a,8.)*3.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.2+pow(a,15.)*3.)*ratio;
      }`}
        fragmentShader={`
      varying float lum;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.72,.86,1.,lum*(1.-smoothstep(.0,.49,r)));
      }`}
      />
    </points>
  )
}
let webgl: boolean | undefined
function supported() {
  if (webgl === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2')
    webgl = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webgl
}
export function Space({ menu, quality, seed }: { menu: boolean; quality: number; seed: number }) {
  return (
    <div className={'space ' + (menu ? '' : 'dim')} aria-hidden>
      <div className="sky" />
      {supported() ? (
        <Canvas
          orthographic
          camera={{ near: 0.1, far: 4000, position: [0, 0, 1400] }}
          dpr={[0.72, 1, Math.min(1.6, devicePixelRatio * 1.25)][quality]}
          gl={{ alpha: true, antialias: true }}
        >
          <Stardust seed={seed} quality={quality} />
          {menu && (
            <Suspense fallback={null}>
              <Planet />
            </Suspense>
          )}
        </Canvas>
      ) : (
        menu && <div className="fallback" />
      )}
    </div>
  )
}
