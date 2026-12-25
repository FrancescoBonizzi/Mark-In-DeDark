import type { Container } from "pixi.js";
import Camera from "../world/Camera.ts";
import ParticleSystem from "./ParticleSystem.ts";

/** Le faville che salgono da un braciere a fiamma nuda: una per volta, lente, che si spengono in alto. */
export class BrazierSparksParticleSystem extends ParticleSystem {
    /** `container`: nelle coordinate del mondo e sopra il buio, ma sfuma col mondo quando Mark muore. */
    constructor(camera: Camera, container: Container) {
        super(
            camera,
            /* density */          60,
            /* numParticles */     { min: 1, max: 1 },
            /* speed */            { min: 40, max: 110 },
            /* acceleration */     { min: -20, max: 20 },
            /* lifetimeSeconds */  { min: 0.6, max: 1.6 },
            /* scale */            { min: 0.1, max: 0.35 },
            /* spawnAngle */       { min: 65, max: 115 },
            /* blendMode */        "add",
            /* perspectiveEffect */null,
            /* colors */           ["#FFCC00", "#FF9A2E", "#FF5400"],
        );
        for (const p of this._freeParticles) container.addChild(p.sprite);
    }
}
