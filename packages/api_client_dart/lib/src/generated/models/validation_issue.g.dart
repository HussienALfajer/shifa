// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'validation_issue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ValidationIssue _$ValidationIssueFromJson(Map<String, dynamic> json) =>
    ValidationIssue(
      code: $enumDecode(_$ValidationIssueCodeEnumMap, json['code']),
      path: json['path'] as String,
      reason: $enumDecodeNullable(
        _$ValidationIssueReasonEnumMap,
        json['reason'],
      ),
    );

Map<String, dynamic> _$ValidationIssueToJson(ValidationIssue instance) =>
    <String, dynamic>{
      'code': instance.code,
      'path': instance.path,
      'reason': ?instance.reason,
    };

const _$ValidationIssueCodeEnumMap = {
  ValidationIssueCode.invalidType: 'invalid_type',
  ValidationIssueCode.tooBig: 'too_big',
  ValidationIssueCode.tooSmall: 'too_small',
  ValidationIssueCode.invalidFormat: 'invalid_format',
  ValidationIssueCode.notMultipleOf: 'not_multiple_of',
  ValidationIssueCode.unrecognizedKeys: 'unrecognized_keys',
  ValidationIssueCode.invalidUnion: 'invalid_union',
  ValidationIssueCode.invalidKey: 'invalid_key',
  ValidationIssueCode.invalidElement: 'invalid_element',
  ValidationIssueCode.invalidValue: 'invalid_value',
  ValidationIssueCode.custom: 'custom',
  ValidationIssueCode.areaNotInCity: 'area_not_in_city',
};

const _$ValidationIssueReasonEnumMap = {
  ValidationIssueReason.timeZone: 'time_zone',
  ValidationIssueReason.overlapSameDay: 'overlap_same_day',
  ValidationIssueReason.endBeforeStart: 'end_before_start',
  ValidationIssueReason.afterMidnight: 'after_midnight',
  ValidationIssueReason.shorterThanStep: 'shorter_than_step',
  ValidationIssueReason.capacityRange: 'capacity_range',
  ValidationIssueReason.effectiveDate: 'effective_date',
  ValidationIssueReason.range: 'range',
  ValidationIssueReason.past: 'past',
  ValidationIssueReason.notOffered: 'not_offered',
  ValidationIssueReason.roomNotOfType: 'room_not_of_type',
  ValidationIssueReason.tooShort: 'too_short',
  ValidationIssueReason.moveTarget: 'move_target',
  ValidationIssueReason.showBy: 'show_by',
  ValidationIssueReason.lastCurrency: 'last_currency',
  ValidationIssueReason.overrideMaxBound: 'override_max_bound',
  ValidationIssueReason.maxCategories: 'max_categories',
  ValidationIssueReason.cashUnit: 'cash_unit',
  ValidationIssueReason.percent: 'percent',
  ValidationIssueReason.giveAboveReceive: 'give_above_receive',
  ValidationIssueReason.oldPound: 'old_pound',
  ValidationIssueReason.notToday: 'not_today',
  ValidationIssueReason.baseCurrency: 'base_currency',
  ValidationIssueReason.currencyOff: 'currency_off',
  ValidationIssueReason.branchScope: 'branch_scope',
  ValidationIssueReason.reasonRequired: 'reason_required',
  ValidationIssueReason.rate: 'rate',
  ValidationIssueReason.overrideOutOfBound: 'override_out_of_bound',
  ValidationIssueReason.branchPriceCurrency: 'branch_price_currency',
  ValidationIssueReason.priceRequired: 'price_required',
  ValidationIssueReason.branch: 'branch',
  ValidationIssueReason.appointmentType: 'appointment_type',
  ValidationIssueReason.inactiveWithTypes: 'inactive_with_types',
  ValidationIssueReason.discountValue: 'discount_value',
  ValidationIssueReason.archivedCategory: 'archived_category',
  ValidationIssueReason.countCurrency: 'count_currency',
  ValidationIssueReason.noteValue: 'note_value',
  ValidationIssueReason.transferCurrency: 'transfer_currency',
  ValidationIssueReason.transferReference: 'transfer_reference',
  ValidationIssueReason.allocationSum: 'allocation_sum',
  ValidationIssueReason.allocationLine: 'allocation_line',
  ValidationIssueReason.invoicePatient: 'invoice_patient',
  ValidationIssueReason.invoiceBranch: 'invoice_branch',
  ValidationIssueReason.duplicateInvoice: 'duplicate_invoice',
  ValidationIssueReason.changeCurrency: 'change_currency',
  ValidationIssueReason.overrideNonCash: 'override_non_cash',
  ValidationIssueReason.transferOverDue: 'transfer_over_due',
  ValidationIssueReason.creditOverDue: 'credit_over_due',
  ValidationIssueReason.depositTarget: 'deposit_target',
  ValidationIssueReason.planSumMismatch: 'plan_sum_mismatch',
  ValidationIssueReason.pastDueDate: 'past_due_date',
  ValidationIssueReason.refundCurrency: 'refund_currency',
  ValidationIssueReason.refundTarget: 'refund_target',
  ValidationIssueReason.pctRange: 'pct_range',
  ValidationIssueReason.labPctRange: 'lab_pct_range',
  ValidationIssueReason.beforeMonthStart: 'before_month_start',
  ValidationIssueReason.notADoctor: 'not_a_doctor',
  ValidationIssueReason.ruleDateTaken: 'rule_date_taken',
  ValidationIssueReason.appointmentNotInRoom: 'appointment_not_in_room',
  ValidationIssueReason.visitTypeRequired: 'visit_type_required',
  ValidationIssueReason.unknownLinkId: 'unknown_link_id',
  ValidationIssueReason.sectionTooLong: 'section_too_long',
  ValidationIssueReason.scale: 'scale',
  ValidationIssueReason.systolicNotAbove: 'systolic_not_above',
  ValidationIssueReason.takenAt: 'taken_at',
  ValidationIssueReason.visitOrAppointment: 'visit_or_appointment',
  ValidationIssueReason.appointmentNotArrived: 'appointment_not_arrived',
  ValidationIssueReason.lowAboveHigh: 'low_above_high',
  ValidationIssueReason.outsideLimits: 'outside_limits',
  ValidationIssueReason.bandNotClassified: 'band_not_classified',
  ValidationIssueReason.hoursRange: 'hours_range',
};
