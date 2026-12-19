import { dispatchCheck } from "../services/monitorService.js";
import type { Request, Response, NextFunction } from "express";
import * as service from "../services/endpointService.js";
import {
  createEndpointSchema,
  updateEndpointSchema,
} from "../validators/endpointValidator.js";
import { AppError } from "../utils/AppError.js";

function userId(req: Request): string {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }
  return req.auth.sub;
}

function endpointId(req: Request): string {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new AppError(400, "INVALID_ID", "Invalid endpoint ID");
  }

  return id;
}

export async function create(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const input = createEndpointSchema.parse(req.body);
    const endpoint = await service.createEndpoint(userId(req), input);

    void dispatchCheck(
      endpoint._id.toString(),
      userId(req),
      "initial"
    ).catch(() => {});

    res.status(201).json({
      success: true,
      data: endpoint,
    });
  } catch (error) {
    next(error);
  }
}

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const endpoints = await service.listEndpoints(userId(req));
    res.json({ success: true, data: endpoints });
  } catch (error) {
    next(error);
  }
}

export async function getOne(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const endpoint = await service.getEndpoint(
      userId(req),
      endpointId(req)
    );

    res.json({ success: true, data: endpoint });
  } catch (error) {
    next(error);
  }
}

export async function update(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const input = updateEndpointSchema.parse(req.body);

    const endpoint = await service.updateEndpoint(
      userId(req),
      endpointId(req),
      input
    );

    res.json({ success: true, data: endpoint });
  } catch (error) {
    next(error);
  }
}

export async function remove(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    await service.deleteEndpoint(userId(req), endpointId(req));

    res.json({
      success: true,
      message: "Endpoint deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}

export async function checkNow(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = endpointId(req);
    const owner = userId(req);

    await service.getEndpoint(owner, id);

    const result = await dispatchCheck(id, owner, "manual");

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
