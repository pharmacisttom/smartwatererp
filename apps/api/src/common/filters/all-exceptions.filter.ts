import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '@smartwater/database';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'เกิดข้อผิดพลาดภายในระบบ';
    let details: unknown;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();
      if (typeof resBody === 'string') {
        message = resBody;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const obj = resBody as Record<string, unknown>;
        message = typeof obj.message === 'string'
          ? obj.message
          : Array.isArray(obj.message)
            ? obj.message.join(', ')
            : exception.message;
        code = typeof obj.code === 'string' ? obj.code : HttpStatus[statusCode] ?? 'HTTP_ERROR';
        if (obj.details !== undefined) {
          details = obj.details;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        code = 'DUPLICATE_RECORD';
        message = 'รหัสหรือข้อมูลซ้ำกับรายการที่มีอยู่ในระบบแล้ว';
      } else if (exception.code === 'P2003') {
        statusCode = HttpStatus.BAD_REQUEST;
        code = 'FOREIGN_KEY_VIOLATION';
        message = 'ข้อมูลอ้างอิงไม่ถูกต้องหรือไม่พบรายการหลัก';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        code = 'RECORD_NOT_FOUND';
        message = 'ไม่พบข้อมูลที่ต้องการ';
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        JSON.stringify({
          requestId: request.requestId,
          method: request.method,
          path: request.url,
          error: exception.message,
        }),
      );
    }

    response.status(statusCode).json({
      statusCode,
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
