// The patient's balance card and movements (slice A-06-07; spec A-06 criterion 45): `billing.view`,
// the service finds the branches the member may read the chart's billing in (404 otherwise).
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  billingPatientBalance,
  billingPatientMovements,
  type PatientBalance,
  type PatientMovements,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { BillingPatientBalanceService } from './patient-balance.service.ts';

@Controller('billing/patients')
export class BillingPatientBalanceController {
  constructor(
    @Inject(BillingPatientBalanceService) private readonly balances: BillingPatientBalanceService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('billing.view')
  @Contract(billingPatientBalance)
  @Get(':patientId/balance')
  balance(
    @Param() params: RequestParams<typeof billingPatientBalance>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PatientBalance> {
    return this.balances.balance(
      { scope, principal, permissions: this.permissions },
      params.patientId,
    );
  }

  @RequirePermission('billing.view')
  @Contract(billingPatientMovements)
  @Get(':patientId/movements')
  movements(
    @Param() params: RequestParams<typeof billingPatientMovements>,
    @Query() query: RequestQuery<typeof billingPatientMovements>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PatientMovements> {
    return this.balances.movements(
      { scope, principal, permissions: this.permissions },
      params.patientId,
      query.cursor,
    );
  }
}
