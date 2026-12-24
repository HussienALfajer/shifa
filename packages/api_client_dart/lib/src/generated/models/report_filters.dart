// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'installment_basis.dart';
import 'report_group_by.dart';
import 'report_period.dart';

part 'report_filters.g.dart';

@JsonSerializable()
class ReportFilters {
  const ReportFilters({
    required this.basis,
    required this.branchIds,
    required this.currency,
    required this.from,
    required this.groupBy,
    required this.memberIds,
    required this.period,
    required this.to,
  });

  factory ReportFilters.fromJson(Map<String, Object?> json) =>
      _$ReportFiltersFromJson(json);

  @JsonKey(includeIfNull: true)
  final InstallmentBasis? basis;
  final List<String> branchIds;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final String? from;
  @JsonKey(includeIfNull: true)
  final ReportGroupBy? groupBy;
  final List<String> memberIds;
  final ReportPeriod period;
  @JsonKey(includeIfNull: true)
  final String? to;

  Map<String, Object?> toJson() => _$ReportFiltersToJson(this);
}
