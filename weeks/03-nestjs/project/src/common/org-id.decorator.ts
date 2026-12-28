import { BadRequestException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext, type GqlContextType } from '@nestjs/graphql';
import { idFromText } from './ids.js';

// @OrgId() reads the x-org-id header: which clinic is asking?
export const OrgId = createParamDecorator((_data: unknown, context: ExecutionContext): number => {
  // GraphQL keeps the request in a different place than REST
  const request =
    context.getType<GqlContextType>() === 'graphql'
      ? GqlExecutionContext.create(context).getContext().req
      : context.switchToHttp().getRequest();
  const result = idFromText.safeParse(request.headers['x-org-id']);

  if (!result.success) {
    throw new BadRequestException('x-org-id header must be a positive whole number');
  }
  return result.data;
});
