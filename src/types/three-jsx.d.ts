import { Object3DNode, BufferGeometryNode, MaterialNode } from '@react-three/fiber';
import * as THREE from 'three';

declare global {
    namespace JSX {
        interface IntrinsicElements {
            mesh: any;
            group: any;
            cylinderGeometry: any;
            meshStandardMaterial: any;
            boxGeometry: any;
            planeGeometry: any;
            sphereGeometry: any;
            ambientLight: any;
            directionalLight: any;
            [elemName: string]: any;
        }
    }
}
