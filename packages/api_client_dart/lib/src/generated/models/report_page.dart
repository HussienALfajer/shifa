// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'alert_chip.dart';
import 'page_data.dart';
import 'page_images.dart';
import 'patient_app_account.dart';
import 'patient_head.dart';
import 'report_draft.dart';
import 'signing_offer.dart';

part 'report_page.g.dart';

@JsonSerializable()
class ReportPage {
  const ReportPage({
    required this.account,
    required this.alerts,
    required this.appDefault,
    required this.images,
    required this.page,
    required this.patient,
    required this.report,
    required this.signing,
  });

  factory ReportPage.fromJson(Map<String, Object?> json) =>
      _$ReportPageFromJson(json);

  final PatientAppAccount account;
  final List<AlertChip> alerts;
  final bool appDefault;
  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final PageData page;
  final PatientHead patient;
  final ReportDraft report;
  final SigningOffer signing;

  Map<String, Object?> toJson() => _$ReportPageToJson(this);
}
