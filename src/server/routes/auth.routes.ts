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
  getMe,
} from "@/server/controllers/auth/auth.contoller";
import { requireAuth } from "../middleware/auth.middleware";

const authRouter = Router();

//public
authRouter.post("/register", validateRequest(registerSchema), register);
authRouter.post("/login", validateRequest(loginSchema), login);

//Autheticated
authRouter.post("/logout", requireAuth, logout);
authRouter.get("/me", requireAuth, getMe);


export default authRouter;