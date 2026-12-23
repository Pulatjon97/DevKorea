import { Box, Typography } from '@mui/material';
import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { colors } from '../theme';

/** Moving parts of the login screen: paper physics, the drawn papers and the skyline. */

export type Role = 'DEVELOPER' | 'COMPANY';
type Phase = 'idle' | 'feeding' | 'open';
type Mode = 'home' | 'drag' | 'fly' | 'feed' | 'gone';

interface Sheet {
	el: HTMLButtonElement | null;
	mode: Mode;
	x: number; // offset from its place on the wall
	y: number;
	vx: number;
	vy: number;
	rot: number;
	grabX: number;
	grabY: number;
	px: number; // pointer target while dragging
	py: number;
	moved: boolean;
}

const ROLES: Role[] = ['DEVELOPER', 'COMPANY'];
const TILT: Record<Role, number> = { DEVELOPER: -5, COMPANY: 4 };
const FEED_SPEED = 330; // px per second through the rollers
const newSheet = (): Sheet => ({ el: null, mode: 'home', x: 0, y: 0, vx: 0, vy: 0, rot: 0, grabX: 0, grabY: 0, px: 0, py: 0, moved: false });
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** `locked` stops the papers from moving while the form is being sent */
export function useApplicationMachine(locked: boolean) {
	const [phase, setPhaseState] = useState<Phase>('idle');
	const [role, setRoleState] = useState<Role | null>(null);
	const [near, setNear] = useState(false);
	const [printing, setPrinting] = useState(false);

	const stageRef = useRef<HTMLDivElement>(null);
	const slotRef = useRef<HTMLDivElement>(null);
	const formRef = useRef<HTMLDivElement>(null);
	const firstFieldRef = useRef<HTMLInputElement>(null);
	const sheets = useRef<Record<Role, Sheet>>({ DEVELOPER: newSheet(), COMPANY: newSheet() });
	const phaseRef = useRef<Phase>('idle');
	const lockedRef = useRef(locked);
	lockedRef.current = locked;
	const touched = useRef(false);

	const setPhase = useCallback((p: Phase) => {
		phaseRef.current = p;
		setPhaseState(p);
	}, []);

	/** Put `next` in the machine and send the other paper back to its place */
	const load = useCallback((next: Role) => {
		for (const r of ROLES) {
			const s = sheets.current[r];
			if (r === next) s.mode = 'gone';
			else if (s.mode === 'gone') Object.assign(s, { mode: 'home', x: 0, y: calm() ? 0 : -260, vx: 0, vy: 0 });
		}
		setRoleState(next);
	}, []);

	const finishFeed = useCallback(
		(r: Role) => {
			load(r);
			setPhase('open');
			setPrinting(true);
		},
		[load, setPhase],
	);

	// print the form: it comes out in short pulls, like paper from a machine
	useEffect(() => {
		if (!printing) return;
		const done = () => {
			setPrinting(false);
			// no autofocus on phones: the keyboard would cover the form
			if (window.matchMedia('(hover: hover)').matches) firstFieldRef.current?.focus({ preventScroll: true });
		};
		const el = formRef.current;
		if (!el || calm() || !el.animate) return done();
		stageRef.current?.scrollTo({ top: 0 });
		const pulls = [-100, -78, -76, -52, -50, -24, -22, 0];
		const anim = el.animate(pulls.map((p) => ({ transform: `translateY(${p}%)` })), { duration: 1050, easing: 'linear' });
		anim.onfinish = done;
		return () => {
			anim.onfinish = null;
			anim.cancel();
		};
	}, [printing]);

	const insert = useCallback(
		(r: Role) => {
			const s = sheets.current[r];
			if (lockedRef.current || phaseRef.current === 'feeding' || s.mode === 'gone') return;
			touched.current = true;
			if (calm()) return finishFeed(r);
			s.mode = 'fly';
			setPhase('feeding');
		},
		[finishFeed, setPhase],
	);

	// one animation loop moves both papers directly, without re-rendering React
	useEffect(() => {
		let frame = 0;
		let last = performance.now();
		let wasNear = false;
		const started = last;
		let nudges = 0;

		const tick = (now: number) => {
			const dt = Math.min((now - last) / 1000, 1 / 30);
			last = now;
			const slot = slotRef.current?.getBoundingClientRect();
			let isNear = false;

			// a small tug towards the machine shows that the résumé can be moved
			if (!touched.current && !calm() && nudges < 3 && now - started > 1800 + nudges * 3600) {
				nudges++;
				const s = sheets.current.DEVELOPER;
				s.vx = window.innerWidth >= 900 ? 420 : 0;
				s.vy = window.innerWidth >= 900 ? -60 : 380;
			}

			for (const r of ROLES) {
				const s = sheets.current[r];
				const el = s.el;
				const home = el?.parentElement?.getBoundingClientRect();
				if (!el || !home || !slot) continue;

				// where this paper sits when its bottom edge touches the slot
				const slotX = slot.left + slot.width / 2 - (home.left + home.width / 2);
				const slotY = slot.top + 8 - home.bottom;
				const nearSlot = Math.abs(s.x - slotX) < slot.width * 0.42 && Math.abs(s.y - slotY) < 130;
				let clip = 0;

				if (s.mode === 'feed') {
					s.x += (slotX - s.x) * Math.min(1, dt * 16);
					s.y += FEED_SPEED * dt;
					s.rot *= 0.7;
					clip = Math.max(0, s.y - slotY);
					if (clip >= home.height) finishFeed(r);
				} else if (s.mode !== 'gone') {
					let tx = 0;
					let ty = 0;
					let stiff = 130;
					let damp = 13;
					if (s.mode === 'drag') {
						tx = s.px;
						ty = s.py;
						stiff = 520;
						damp = 34;
						if (nearSlot) {
							isNear = true;
							tx += (slotX - tx) * 0.55; // the slot pulls gently
						}
					} else if (s.mode === 'fly') {
						tx = slotX;
						ty = slotY - 14;
						stiff = 170;
						damp = 24;
						if (Math.hypot(s.x - tx, s.y - ty) < 10) s.mode = 'feed';
					}
					s.vx += ((tx - s.x) * stiff - s.vx * damp) * dt;
					s.vy += ((ty - s.y) * stiff - s.vy * damp) * dt;
					s.x += s.vx * dt;
					s.y += s.vy * dt;
					const tilt = s.mode === 'home' ? TILT[r] : nearSlot ? 0 : TILT[r] / 2;
					const lean = Math.max(-22, Math.min(22, s.vx * 0.018));
					s.rot += (tilt + lean - s.rot) * Math.min(1, dt * 12);
				}

				el.style.visibility = s.mode === 'gone' ? 'hidden' : '';
				el.style.zIndex = s.mode === 'home' ? '5' : '6';
				el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) rotate(${s.rot}deg)`;
				el.style.clipPath = clip > 0 ? `inset(0 0 ${clip}px 0)` : 'none';
			}

			if (isNear !== wasNear) {
				wasNear = isNear;
				setNear(isNear);
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [finishFeed]);

	const release = (r: Role) => {
		const s = sheets.current[r];
		if (s.mode !== 'drag') return;
		s.mode = 'home';
		const slot = slotRef.current?.getBoundingClientRect();
		const paper = s.el?.getBoundingClientRect();
		if (!s.moved || !slot || !paper) return;
		const overX = Math.abs(paper.left + paper.width / 2 - (slot.left + slot.width / 2)) < slot.width * 0.5;
		const overY = paper.bottom > slot.top - 120 && paper.top < slot.bottom;
		if (overX && overY) insert(r);
	};

	const paperProps = (r: Role) => ({
		ref: (el: HTMLButtonElement | null) => {
			sheets.current[r].el = el;
		},
		onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
			const s = sheets.current[r];
			if (e.button !== 0 || lockedRef.current || phaseRef.current === 'feeding' || s.mode === 'gone') return;
			touched.current = true;
			e.currentTarget.setPointerCapture(e.pointerId);
			Object.assign(s, { mode: 'drag', moved: false, grabX: e.clientX - s.x, grabY: e.clientY - s.y, px: s.x, py: s.y });
		},
		onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
			const s = sheets.current[r];
			if (s.mode !== 'drag') return;
			const px = e.clientX - s.grabX;
			const py = e.clientY - s.grabY;
			if (Math.hypot(px - s.px, py - s.py) > 0 && Math.hypot(px, py) > 6) s.moved = true;
			s.px = px;
			s.py = py;
		},
		onPointerUp: () => release(r),
		onPointerCancel: () => {
			const s = sheets.current[r];
			if (s.mode === 'drag') s.mode = 'home';
		},
		// tap, Enter and Space all insert the paper; the click after a drag does not
		onClick: () => {
			const s = sheets.current[r];
			if (s.moved) s.moved = false;
			else insert(r);
		},
	});

	return { phase, role, near, printing, stageRef, slotRef, formRef, firstFieldRef, paperProps, setRole: load };
}

const line = (w: string, c = '#d5dbe9') => <Box sx={{ height: 5, width: w, borderRadius: 3, bgcolor: c }} />;

/** The résumé (with the photo box Korean résumés have) and the job post */
export function PaperFace({ kind, title }: { kind: Role; title: string }) {
	const dev = kind === 'DEVELOPER';
	const accent = dev ? colors.blue : colors.red;
	return (
		<Box sx={{ position: 'absolute', inset: 0, p: { xs: 1.25, md: 1.75 }, display: 'flex', flexDirection: 'column', gap: { xs: '6px', md: '9px' }, pointerEvents: 'none' }}>
			<Typography sx={{ fontWeight: 800, fontSize: { xs: 15, md: 19 }, lineHeight: 1.1, letterSpacing: '-0.02em', color: '#0f1b3d' }}>{title}</Typography>
			{dev ? (
				<Box sx={{ display: 'flex', gap: 1 }}>
					<Box component="svg" viewBox="0 0 30 38" sx={{ width: { xs: 30, md: 42 }, flex: 'none', bgcolor: '#dfe8ff' }}>
						<circle cx="15" cy="15" r="6.5" fill={accent} />
						<path d="M3 38c0-9 5-13 12-13s12 4 12 13z" fill={accent} />
					</Box>
					<Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px', pt: '3px' }}>
						{line('90%', '#0f1b3d')}
						{line('70%')}
						{line('80%')}
					</Box>
				</Box>
			) : (
				<Box component="svg" viewBox="0 0 120 46" sx={{ width: '100%', bgcolor: '#fdecec' }}>
					<path d="M14 46V20h24v26zM42 46V8h30v38zM76 46V26h28v20z" fill={accent} />
					<path d="M49 15h6v5h-6zM59 15h6v5h-6zM49 25h6v5h-6zM59 25h6v5h-6zM54 36h6v10h-6zM20 26h5v4h-5zM28 26h5v4h-5zM82 32h5v4h-5zM92 32h5v4h-5z" fill="#fff" />
				</Box>
			)}
			{line('100%')}
			{line('86%')}
			{line('94%')}
			<Box sx={{ display: 'flex', gap: '5px', mt: 'auto' }}>
				{(dev ? [30, 22, 26] : [46, 30]).map((w, i) => (
					<Box key={i} sx={{ height: { xs: 10, md: 13 }, width: `${w}%`, borderRadius: 2, bgcolor: i ? (dev ? '#dfe8ff' : '#fdecec') : accent }} />
				))}
			</Box>
		</Box>
	);
}

// x, width, height of each building (viewBox 1200 x 260)
const BUILDINGS = [
	[0, 70, 90], [74, 54, 140], [132, 84, 70], [220, 60, 118], [284, 96, 84], [470, 70, 104], [544, 50, 160], [598, 90, 92],
	[692, 64, 130], [760, 88, 76], [940, 72, 112], [1016, 54, 150], [1074, 126, 88],
]; // prettier-ignore

/** Seoul at the bottom of the wall. Office lights come on once you are in. */
export function Skyline({ lit }: { lit: boolean }) {
	return (
		<Box
			component="svg"
			aria-hidden
			viewBox="0 0 1200 260"
			preserveAspectRatio="xMidYMax slice"
			sx={{ position: 'absolute', left: 0, bottom: 0, width: '100%', height: { xs: 150, md: 'max(30vh, 21.7vw)' }, '& rect.w': { transition: 'opacity .3s' }, '@media (prefers-reduced-motion: reduce)': { '& rect.w': { transition: 'none' } } }}
		>
			<g fill="#081235" opacity={0.3}>
				{/* Namsan with its tower */}
				<path d="M330 260c40-60 80-84 104-84s66 24 110 84zM430 178v-48h-7v-14h6v-10h3V60h4v46h3v10h6v14h-7v48z" />
				{/* Lotte World Tower */}
				<path d="M866 260c2-90 8-170 24-228l4 20 4-20c16 58 22 138 24 228z" />
				{BUILDINGS.map(([x, w, h]) => (
					<rect key={x} x={x} y={260 - h} width={w} height={h} />
				))}
			</g>
			<g fill="#ffe9b0">
				{BUILDINGS.flatMap(([x, w, h], b) =>
					Array.from({ length: Math.floor((h - 16) / 20) * Math.floor((w - 10) / 14) }, (_, i) => {
						const cols = Math.floor((w - 10) / 14);
						const on = (i * 7 + b * 5) % 11 < 5;
						return on ? (
							<rect
								key={`${b}-${i}`}
								className="w"
								x={x + 8 + (i % cols) * 14}
								y={260 - h + 12 + Math.floor(i / cols) * 20}
								width={6}
								height={9}
								opacity={lit ? 0.85 : 0}
								style={{ transitionDelay: `${((i * 13 + b * 29) % 40) * 25}ms` }}
							/>
						) : null;
					}),
				)}
			</g>
		</Box>
	);
}
