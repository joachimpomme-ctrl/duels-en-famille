// Pour refaire vendor/three-mash.min.js (lot 41) : npm i three@0.187.0 esbuild, puis npx esbuild three-entry.js --bundle --minify --format=esm --legal-comments=none --outfile=three-mash.min.js. Three.js, licence MIT (c) 2010-2026 three.js authors.
export {WebGLRenderer,Scene,PerspectiveCamera,Group,Mesh,InstancedMesh,Object3D,Points,BufferGeometry,BufferAttribute,Float32BufferAttribute,
BoxGeometry,CylinderGeometry,SphereGeometry,TorusGeometry,CapsuleGeometry,PlaneGeometry,ConeGeometry,CircleGeometry,OctahedronGeometry,DodecahedronGeometry,LineSegments,LineBasicMaterial,RingGeometry,LatheGeometry,ExtrudeGeometry,Shape,
MeshStandardMaterial,MeshBasicMaterial,MeshLambertMaterial,PointsMaterial,ShaderMaterial,
DirectionalLight,HemisphereLight,AmbientLight,PointLight,SpotLight,
CanvasTexture,Color,Vector3,Vector2,Matrix4,Quaternion,Euler,Fog,MathUtils,
PCFSoftShadowMap,ACESFilmicToneMapping,SRGBColorSpace,RepeatWrapping,DoubleSide,AdditiveBlending,NormalBlending,LinearMipmapLinearFilter} from 'three';
