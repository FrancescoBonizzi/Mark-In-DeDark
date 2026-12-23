import Camera from "../world/Camera.ts";
import ParticleSystem from "./ParticleSystem.ts";

/** La polvere di un muro che crolla: si allarga in ogni direzione e resta nell'aria un paio di secondi. */
export class WallDustParticleSystem extends ParticleSystem {
    constructor(camera: Camera) {
        super(
            camera,
            /* density */          2,
            /* numParticles */     { min: 150, max: 180 },
            /* speed */            { min: 20, max: 190 },
            /* acceleration */     { min: -60, max: -10 },
            /* lifetimeSeconds */  { min: 0.5, max: 2.2 },
            /* scale */            { min: 0.15, max: 0.5 },
            /* spawnAngle */       { min: 0, max: 360 },
            /* blendMode */        "normal",
            /* perspectiveEffect */null,
            /* colors */           ["#6B4F40", "#5A4236", "#7D6050", "#3D2E27"],
        );
    }
}

/** Le scintille dei mattoni roventi, nell'attimo del colpo. */
export class WallSparksParticleSystem extends ParticleSystem {
    constructor(camera: Camera) {
        super(
            camera,
            /* density */          2,
            /* numParticles */     { min: 50, max: 70 },
            /* speed */            { min: 120, max: 460 },
            /* acceleration */     { min: -260, max: -120 },
            /* lifetimeSeconds */  { min: 0.3, max: 1 },
            /* scale */            { min: 0.1, max: 0.4 },
            /* spawnAngle */       { min: 0, max: 360 },
            /* blendMode */        "add",
            /* perspectiveEffect */null,
            /* colors */           ["#FFCC00", "#FF7A1E", "#FF5400"],
        );
    }
}
