import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// Validation schemas
export const chatRequestSchema = z.object({
  message: z.string().min(1).max(5000),
  userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$|^0\.0\.\d+$/, 'Invalid address format'),
  sessionId: z.string().optional(),
  context: z.record(z.string(), z.any()).optional(),
});

export const sessionRequestSchema = z.object({
  userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$|^0\.0\.\d+$/, 'Invalid address format'),
  metadata: z.record(z.string(), z.any()).optional(),
});

export const preferencesRequestSchema = z.object({
  userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$|^0\.0\.\d+$/, 'Invalid address format'),
  preferences: z.record(z.string(), z.any()),
});

// Validation middleware factory
export function validateRequest<T>(schema: z.ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validatedData = schema.parse(req.body);
      req.body = validatedData;
      return next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        });
      }
      
      return res.status(500).json({
        error: 'Internal server error',
        message: 'Validation processing failed',
      });
    }
  };
}

// Rate limiting middleware
export function createRateLimiter() {
  const requests = new Map<string, { count: number; resetTime: number }>();
  const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'); // 15 minutes
  const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100');

  return (req: Request, res: Response, next: NextFunction) => {
    const identifier = req.ip || 'unknown';
    const now = Date.now();
    
    // Clean up expired entries
    for (const [key, value] of requests.entries()) {
      if (now > value.resetTime) {
        requests.delete(key);
      }
    }
    
    const userRequests = requests.get(identifier);
    
    if (!userRequests) {
      requests.set(identifier, {
        count: 1,
        resetTime: now + windowMs,
      });
      return next();
    }
    
    if (now > userRequests.resetTime) {
      requests.set(identifier, {
        count: 1,
        resetTime: now + windowMs,
      });
      return next();
    }
    
    if (userRequests.count >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Try again in ${Math.ceil((userRequests.resetTime - now) / 1000)} seconds.`,
        retryAfter: Math.ceil((userRequests.resetTime - now) / 1000),
      });
    }
    
    userRequests.count++;
    next();
  };
}

// Error handling middleware
export function errorHandler(error: Error, req: Request, res: Response, next: NextFunction) {
  console.error('Server error:', error);
  
  // Don't send stack trace in production
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  res.status(500).json({
    error: 'Internal server error',
    message: isDevelopment ? error.message : 'Something went wrong',
    ...(isDevelopment && { stack: error.stack }),
  });
}

// Request logging middleware
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      timestamp: new Date().toISOString(),
    };
    
    console.log(`${req.method} ${req.url} ${res.statusCode} - ${duration}ms`);
    
    // Log errors
    if (res.statusCode >= 400) {
      console.error('Request error:', logData);
    }
  });
  
  next();
}


