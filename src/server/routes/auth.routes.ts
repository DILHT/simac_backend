import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import {
  registerSchema,
  loginSchema,
} from "@/server/validations/auth";
import {
  register,
  login,
  logout,
} from "@/server/controllers/auth/auth.contoller";

const authRouter = Router();

authRouter.post("/register", validateRequest(registerSchema), register);
authRouter.post("/login", validateRequest(loginSchema), login);
authRouter.post("/logout", logout); // no body validation needed

export default authRouter;