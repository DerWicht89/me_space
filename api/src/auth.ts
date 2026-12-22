import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction, RequestHandler } from "express";

const JWT_SECRET = process.env.CONSCIOUS_JWT_SECRET ?? "dev-secret-change-me";

export type AuthUser = {
  id: number;
  email: string;
  name: string;
  role: "member" | "partner" | "admin";
};

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email, name: user.name, role: user.role }, JWT_SECRET, {
    expiresIn: "7d",
  });
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Nicht eingeloggt." });
      return;
    }
    try {
      const payload = jwt.verify(header.slice(7), JWT_SECRET) as jwt.JwtPayload;
      req.user = {
        id: Number(payload.sub),
        email: String(payload.email),
        name: String(payload.name),
        role: payload.role as AuthUser["role"],
      };
      next();
    } catch {
      res.status(401).json({ error: "Sitzung abgelaufen. Bitte neu einloggen." });
    }
  };
}

export function requireRole(...roles: AuthUser["role"][]): RequestHandler {
  const auth = requireAuth();
  return (req: Request, res: Response, next: NextFunction) => {
    auth(req, res, (err?: unknown) => {
      if (err) return next(err);
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: "Keine Berechtigung für diese Aktion." });
        return;
      }
      next();
    });
  };
}
