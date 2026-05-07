import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';
import { isProd } from '../../config/env';

export const errorHandler = (
    err: Error,
    _req: Request,
    res: Response,
    _next:NextFunction
) => {
    if(err instanceof ApiError){
        return res.status(err.statusCode).json({
            success: false,
            statusCode: err.statusCode,
            message: err.message,
            errors: err.errors,

        });
    }

    console.error("Unexpected error:", err);
    return res.status(500).json({
        success: false,
        statusCode: 500,
        message: isProd ? "Internal Server Error" : err.message,
        ...(isProd ? {} : { stack: err.stack }),
    });};

   export const notFound = (req: Request, _res: Response, next: NextFunction) => {
    next(new ApiError(404, `Route not Found - ${req.originalUrl}`));
   }
