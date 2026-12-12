// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'rates_footer_item.dart';
import 'session_state.dart';
import 'z_report_approval.dart';
import 'z_report_currency.dart';
import 'z_report_width.dart';

part 'z_report.g.dart';

@JsonSerializable()
class ZReport {
  const ZReport({
    required this.approval,
    required this.branchName,
    required this.cashierName,
    required this.clinicName,
    required this.closedAt,
    required this.countedAt,
    required this.nonCash,
    required this.openedAt,
    required this.perCurrency,
    required this.ratesFooter,
    required this.receiptCount,
    required this.roundingTotal,
    required this.sessionId,
    required this.state,
    required this.timeZone,
    required this.width,
  });

  factory ZReport.fromJson(Map<String, Object?> json) =>
      _$ZReportFromJson(json);

  @JsonKey(includeIfNull: true)
  final ZReportApproval? approval;
  final String branchName;
  @JsonKey(includeIfNull: true)
  final String? cashierName;
  final String clinicName;
  @JsonKey(includeIfNull: true)
  final DateTime? closedAt;
  final DateTime countedAt;
  final Money nonCash;
  final DateTime openedAt;
  final List<ZReportCurrency> perCurrency;
  final List<RatesFooterItem> ratesFooter;
  final int receiptCount;
  final Money roundingTotal;
  final String sessionId;
  final SessionState state;
  final String timeZone;
  final ZReportWidth width;

  Map<String, Object?> toJson() => _$ZReportToJson(this);
}
