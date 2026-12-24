// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'installment_basis.dart';
import 'report_group_by.dart';
import 'report_id_list.dart';
import 'report_period.dart';

part 'report_query.g.dart';

@JsonSerializable()
class ReportQuery {
  const ReportQuery({
    this.basis,
    this.branchIds,
    this.currency,
    this.from,
    this.groupBy,
    this.memberIds,
    this.period,
    this.to,
  });

  factory ReportQuery.fromJson(Map<String, Object?> json) =>
      _$ReportQueryFromJson(json);

  @JsonKey(includeIfNull: false)
  final InstallmentBasis? basis;
  @JsonKey(includeIfNull: false)
  final ReportIdList? branchIds;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  @JsonKey(includeIfNull: false)
  final String? from;
  @JsonKey(includeIfNull: false)
  final ReportGroupBy? groupBy;
  @JsonKey(includeIfNull: false)
  final ReportIdList? memberIds;
  @JsonKey(includeIfNull: false)
  final ReportPeriod? period;
  @JsonKey(includeIfNull: false)
  final String? to;

  Map<String, Object?> toJson() => _$ReportQueryToJson(this);
}
