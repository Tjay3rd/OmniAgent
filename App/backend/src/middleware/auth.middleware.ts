import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../validation/env.zod.js";

//Authentication middleware to verify JWT tokens and attach user info to the request object
export const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
	// Reading token directly from secure httpOnly cookies
	const token = req.cookies.accessToken;
	if (!token) {
		res.status(401).json({ error: "Access token missing" });
		return;
	}

	try {
		const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as any;

		req.user = {
			id: decoded.id,
			tenantId: decoded.tenantId,
			role: decoded.role,
			plan: decoded.plan,
		};
	} catch (error) {
		res.status(401).json({ error: "Session expired" });
		return;
	}
	next();
};

//Authorization middleware to restrict access based on user roles (owner, agent, admin)
export const restrictTo = (...allowedRoles: ("owner" | "admin" | "agent")[]) => {
	return (req: Request, res: Response, next: NextFunction): any => {
		if (!req.user) {
			return res.status(401).json({ error: "Unauthenticated" });
		}

		if (!allowedRoles.includes(req.user.role)) {
			return res.status(403).json({
				error: "Forbidden: Insufficient workspace permissions",
			});
		}

		next();
	};
};
