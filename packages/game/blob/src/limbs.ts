import { Armature, type Bone } from "@papit/armature";

/** Short ones, it's mostly a head. */
const LEG = 18;
const ARM = 21;
export const HIP = 7;

type Limb = { upper: Bone; lower: Bone; target: [number, number]; pole: [number, number] };
type Pose = { ground: boolean; vx: number; vy: number; stride: number; floor: number; lift: number; look: number; hand: { x: number; y: number; angle: number } };

/** Two arms and two legs. Feet and hands are put somewhere, knees and elbows follow. */
export class Limbs {
    private readonly rig = new Armature();
    readonly legs = [this.limb("leg-back", LEG), this.limb("leg-front", LEG)];
    readonly arms = [this.limb("arm-back", ARM), this.limb("arm-front", ARM)];

    private limb(name: string, length: number): Limb {
        const upper = this.rig.add(name, { length }), lower = this.rig.add(`${name}-end`, { length, parent: upper });
        const limb: Limb = { upper, lower, target: [0, length], pole: [100, 0] };
        this.rig.ik(lower, { chain: 2, target: limb.target, pole: limb.pole });
        return limb;
    }

    update({ ground, vx, vy, stride, floor, lift, look, hand }: Pose) {
        const run = Math.min(1, Math.abs(vx) / 190), way = Math.sign(vx) || look;
        this.legs.forEach((leg, i) => {
            const side = i ? 1 : -1, phase = stride + (i ? Math.PI : 0);
            leg.upper.moveTo([side * HIP, 9 + lift, 0]);
            // on the floor it goes back as fast as the body goes forward, in the air it swings ahead
            leg.target[0] = ground ? side * HIP * (1 - run * .7) + Math.sin(phase) * 17 * run * way : side * (vy < 0 ? 7 : 15) - vx * .022;
            leg.target[1] = ground ? floor - 4 - Math.max(0, Math.cos(phase)) * 15 * run : floor - (vy < 0 ? 12 + i * 5 : 2);
            leg.pole[0] = way * 100;
            leg.pole[1] = 30;
        });
        this.arms.forEach((arm, i) => {
            // the front one aims, the other one swings against the legs, or flies up
            arm.upper.moveTo([i ? look * 4 : -look * 19, (i ? 1 : -4) + lift, 0]);
            arm.target[0] = i ? hand.x : -look * (ground ? 32 - run * 4 : 38) + Math.sin(stride) * 15 * run * way;
            arm.target[1] = i ? hand.y : ground ? 20 - run * 8 : vy < 0 ? 16 : -30;
            arm.pole[0] = -look * 40;
            arm.pole[1] = 100;
        });
        this.rig.update();
    }

    /** Through the joint, as a soft bend. */
    static trace(ctx: CanvasRenderingContext2D, { upper, lower }: Limb) {
        const { head, tail } = upper, end = lower.tail;
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        ctx.quadraticCurveTo(tail.x * 1.5 - (head.x + end.x) * .25, tail.y * 1.5 - (head.y + end.y) * .25, end.x, end.y);
    }
}
