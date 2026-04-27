import type { Metadata } from "next";
import { SITE_URL } from "@/constants/site-constants";
import { LoginPage } from "@/components/auth/login-page";

export const metadata: Metadata = {
	alternates: {
		canonical: SITE_URL,
	},
};

export default function Home() {
	return <LoginPage />;
}
