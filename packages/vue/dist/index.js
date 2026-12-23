import { createCommentVNode as e, createElementBlock as t, createElementVNode as n, defineComponent as r, normalizeClass as i, onBeforeUnmount as a, onMounted as o, onUnmounted as s, openBlock as c, ref as l, toDisplayString as u, watch as d } from "vue";
// src/layout.ts
function f(e = {}) {
	let t = typeof document < "u" ? document.documentElement : null, n = e.dark ?? t?.classList.contains("dark") ?? !1, r = n ? "#0d1117" : "#ffffff", i = n ? "#e6edf3" : "#1e232b", a = n ? "#2a3441" : "#e3e6ea", o = {
		showgrid: !0,
		gridcolor: a,
		zerolinecolor: n ? "#4a5766" : "#c3c9d1",
		zerolinewidth: 2,
		showbackground: !0,
		backgroundcolor: n ? "#0b0f16" : "#f5f6f8",
		nticks: 9
	};
	return {
		paper_bgcolor: r,
		plot_bgcolor: r,
		font: {
			family: "Microsoft YaHei, Segoe UI",
			color: i
		},
		margin: {
			l: 0,
			r: 0,
			t: 10,
			b: 0
		},
		legend: {
			bgcolor: n ? "rgba(22,27,34,.78)" : "rgba(255,255,255,.85)",
			bordercolor: a,
			borderwidth: 1,
			font: { size: 11 }
		},
		scene: {
			xaxis: {
				...o,
				title: {
					text: "X 情感",
					font: {
						size: 12,
						color: "#8b98a9"
					}
				}
			},
			yaxis: {
				...o,
				title: {
					text: "Y 逻辑",
					font: {
						size: 12,
						color: "#8b98a9"
					}
				}
			},
			zaxis: {
				...o,
				title: {
					text: "Z 成就",
					font: {
						size: 12,
						color: "#8b98a9"
					}
				}
			},
			aspectmode: "cube",
			camera: { eye: {
				x: 1.65,
				y: 1.5,
				z: 1
			} }
		}
	};
}
// src/SpiralChart.vue?vue&type=script&setup=true&lang.ts
var p = { class: "pk-spiral__head" }, m = { class: "pk-spiral__title" }, h = { class: "pk-spiral__hint" }, g = { class: "pk-spiral__body" }, _ = {
	key: 0,
	class: "pk-spiral__overlay"
}, v = /*#__PURE__*/ ((e, t) => {
	let n = e.__vccOpts || e;
	for (let [e, r] of t) n[e] = r;
	return n;
})(/* @__PURE__ */ r({
	__name: "SpiralChart",
	props: {
		traces: {},
		title: { default: "成就螺线（3D）" },
		hint: { default: "拖动旋转 · 滚轮缩放 · 悬停查看" },
		overlay: { default: null },
		dark: {
			type: Boolean,
			default: void 0
		}
	},
	setup(r) {
		let v = r, y = l(null), b = null, x = !1;
		async function S() {
			b ||= (await import("plotly.js/dist/plotly.min.js")).default;
		}
		async function C() {
			y.value && x && (await S(), b && x && y.value && await b.react(y.value, v.traces, f({ dark: v.dark }), {
				displaylogo: !1,
				responsive: !0
			}));
		}
		d(() => v.traces, () => void C()), d(() => v.dark, () => void C());
		let w = typeof window < "u" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
		function T() {
			C();
		}
		let E = null;
		return o(() => {
			x = !0, C(), typeof ResizeObserver < "u" && y.value && (E = new ResizeObserver(() => {
				x && y.value && b && b.Plots.resize(y.value);
			}), E.observe(y.value)), w?.addEventListener("change", T);
		}), s(() => {
			w?.removeEventListener("change", T);
		}), a(() => {
			x = !1, E?.disconnect(), y.value && b && b.purge(y.value);
		}), (a, o) => (c(), t("section", { class: i(["pk-spiral", { "pk-spiral--dark": r.dark }]) }, [n("header", p, [n("span", m, u(r.title), 1), n("span", h, u(r.hint), 1)]), n("div", g, [n("div", {
			ref_key: "plotEl",
			ref: y,
			class: "pk-spiral__plot"
		}, null, 512), r.overlay ? (c(), t("div", _, u(r.overlay), 1)) : e("", !0)])], 2));
	}
}), [["__scopeId", "data-v-d5e94f24"]]);
export { v as SpiralChart, f as baseLayout };
