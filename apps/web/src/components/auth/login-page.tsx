"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
	CloudUpload,
	Mail,
	MonitorPlay,
	ShieldCheck,
	Sparkles,
	Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils/ui";

const LOGIN_LOGO_URL = "/login-logo.png";

const FEATURE_ITEMS = [
	{ icon: MonitorPlay, label: "多机剪辑" },
	{ icon: Zap, label: "极速导出" },
	{ icon: CloudUpload, label: "云端备份" },
	{ icon: ShieldCheck, label: "一键分享" },
];

type MockLoginProvider = "password" | "google" | "apple" | "phone";

const ALT_LOGIN_OPTIONS = [
	{ id: "google", label: "Google", icon: "G" },
	{ id: "apple", label: "Apple", icon: "" },
	{ id: "phone", label: "手机验证码", icon: "◫" },
] as const satisfies ReadonlyArray<{
	id: Exclude<MockLoginProvider, "password">;
	label: string;
	icon: string;
}>;

export function LoginPage() {
	const router = useRouter();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [showPassword, setShowPassword] = useState(false);

	const mockLogin = async ({ provider }: { provider?: MockLoginProvider }) => {
		setIsSubmitting(true);

		if (provider === "password" && (!email.trim() || !password.trim())) {
			toast.error("请输入邮箱和密码");
			setIsSubmitting(false);
			return;
		}

		await new Promise((resolve) => window.setTimeout(resolve, 700));
		toast.success(
			provider === "password" ? "登录成功，正在进入项目页" : "模拟登录成功",
		);
		router.push("/projects");
	};

	return (
		<main className="relative min-h-screen overflow-hidden bg-[#040507] text-white">
			<Image
				src="/login-football.png"
				alt="XbotgoCut football hero background"
				fill
				priority
				className="object-cover object-center"
			/>
			<div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,4,8,0.88)_0%,rgba(3,4,8,0.45)_38%,rgba(3,4,8,0.15)_62%,rgba(3,4,8,0.3)_100%)]" />
			<div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(198,255,70,0.14),_transparent_24%),radial-gradient(circle_at_bottom_left,_rgba(255,255,255,0.1),_transparent_22%)]" />

			<div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1660px] flex-col justify-between px-5 py-6 sm:px-8 lg:px-12 lg:py-10">
				<div className="flex items-start justify-between gap-8">
					<section className="max-w-[520px] space-y-8 pt-3">
						<div className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-black/18 px-4 py-2 backdrop-blur-sm">
							<Image
								src={LOGIN_LOGO_URL}
								alt="XbotgoCut"
								width={30}
								height={30}
							/>
							<span className="text-base font-semibold tracking-[0.18em] text-white/92 uppercase">
								XbotgoCut
							</span>
						</div>

						<div className="space-y-5">
							<p className="text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-[5.1rem]">
								记录每一刻
							</p>
							<p className="text-5xl font-black tracking-tight text-[#c6ff46] sm:text-6xl lg:text-[5.1rem]">
								精彩运动瞬间
							</p>
							<p className="max-w-[440px] text-base leading-8 text-white/78 sm:text-lg">
								专业运动相机 · 精准记录 · 分享你的高光时刻。让拍摄、剪辑、
								复盘与分享全部在同一个工作流中完成。
							</p>
						</div>
					</section>

					<section className="relative my-auto w-full max-w-[470px] rounded-[2rem] border border-white/16 bg-[linear-gradient(180deg,rgba(255,255,255,0.94)_0%,rgba(248,248,242,0.9)_100%)] p-6 text-black shadow-[0_30px_90px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:p-8">
						<div className="absolute right-0 top-0 h-40 w-40 bg-[radial-gradient(circle,_rgba(198,255,70,0.25)_1.1px,transparent_1.1px)] [background-size:9px_9px] opacity-65" />

						<div className="relative z-10 space-y-7">
							<div className="space-y-4 text-center">
								<div className="inline-flex items-center gap-3">
									<Image
										src={LOGIN_LOGO_URL}
										alt="XbotgoCut"
										width={34}
										height={34}
									/>
									<span className="text-[2rem] font-black tracking-tight">
										XbotgoCut
									</span>
								</div>
								<p className="text-base text-black/60 sm:text-lg">
									欢迎回来，登录你的账户继续创作
								</p>
							</div>

							<form
								className="space-y-5"
								onSubmit={(event) => {
									event.preventDefault();
									void mockLogin({ provider: "password" });
								}}
							>
								<div className="space-y-4">
									<FieldShell icon={<Mail className="size-4 text-black/45" />}>
										<Input
											value={email}
											onChange={(event) => setEmail(event.target.value)}
											type="email"
											placeholder="邮箱地址"
											size="lg"
											className="h-14 border-0 bg-transparent pl-12 text-base shadow-none focus-visible:ring-0"
											containerClassName="w-full"
										/>
									</FieldShell>

									<FieldShell
										icon={<Sparkles className="size-4 text-black/45" />}
									>
										<Input
											value={password}
											onChange={(event) => setPassword(event.target.value)}
											type="password"
											placeholder="密码"
											size="lg"
											showPassword={showPassword}
											onShowPasswordChange={setShowPassword}
											className="h-14 border-0 bg-transparent pl-12 text-base shadow-none focus-visible:ring-0"
											containerClassName="w-full"
										/>
									</FieldShell>
								</div>

								<div className="flex justify-end">
									<button
										type="button"
										className="text-sm font-semibold text-[#89bb1e] transition hover:text-[#648b13]"
										onClick={() => toast("忘记密码功能稍后接入")}
									>
										忘记密码？
									</button>
								</div>

								<Button
									type="submit"
									disabled={isSubmitting}
									className="h-14 w-full rounded-2xl bg-black text-lg font-bold text-white hover:bg-black/92"
								>
									{isSubmitting ? "登录中..." : "登录"}
								</Button>
							</form>

							<div className="flex items-center gap-4 text-sm text-black/35">
								<div className="h-px flex-1 bg-black/10" />
								<span>或使用以下方式登录</span>
								<div className="h-px flex-1 bg-black/10" />
							</div>

							<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
								{ALT_LOGIN_OPTIONS.map((option) => (
									<Button
										key={option.id}
										type="button"
										variant="outline"
										disabled={isSubmitting}
										className={cn(
											"h-13 rounded-2xl border-black/10 bg-white text-black shadow-none hover:bg-[#f6f7ef]",
											option.id === "phone" && "sm:col-span-1",
										)}
										onClick={() =>
											void mockLogin({
												provider: option.id,
											})
										}
									>
										<span className="text-base font-semibold">
											{option.icon}
										</span>
										<span className="text-sm font-semibold">
											{option.label}
										</span>
									</Button>
								))}
							</div>

							<div className="flex flex-wrap items-center justify-center gap-2 text-sm text-black/55">
								<span>还没有账号？</span>
								<button
									type="button"
									className="font-semibold text-[#89bb1e] transition hover:text-[#648b13]"
									onClick={() => toast("注册流程当前为 mock，可直接登录体验")}
								>
									立即注册
								</button>
							</div>
						</div>
					</section>
				</div>

				<div className="grid max-w-[560px] grid-cols-2 gap-3 pt-8 sm:grid-cols-4 lg:pt-0">
					{FEATURE_ITEMS.map(({ icon: Icon, label }) => (
						<div
							key={label}
							className="rounded-2xl border border-white/12 bg-black/22 px-4 py-4 text-center shadow-[0_14px_40px_rgba(0,0,0,0.22)] backdrop-blur-md"
						>
							<Icon className="mx-auto mb-3 size-5 text-[#c6ff46]" />
							<p className="text-sm font-medium text-white/90">{label}</p>
						</div>
					))}
				</div>
			</div>
		</main>
	);
}

function FieldShell({
	icon,
	children,
}: {
	icon: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="relative overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_14px_40px_rgba(0,0,0,0.04)]">
			<div className="pointer-events-none absolute inset-y-0 left-0 flex w-12 items-center justify-center">
				{icon}
			</div>
			{children}
		</div>
	);
}
