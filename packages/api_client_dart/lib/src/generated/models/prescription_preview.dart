// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'page_data.dart';
import 'page_images.dart';
import 'patient_app_account.dart';
import 'safety_summary.dart';
import 'signing_offer.dart';

part 'prescription_preview.g.dart';

@JsonSerializable()
class PrescriptionPreview {
  const PrescriptionPreview({
    required this.account,
    required this.appDefault,
    required this.diagnoses,
    required this.images,
    required this.incomplete,
    required this.page,
    required this.safety,
    required this.signing,
  });

  factory PrescriptionPreview.fromJson(Map<String, Object?> json) =>
      _$PrescriptionPreviewFromJson(json);

  final PatientAppAccount account;
  final bool appDefault;
  final List<String> diagnoses;
  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final List<String> incomplete;
  final PageData page;
  final SafetySummary safety;
  final SigningOffer signing;

  Map<String, Object?> toJson() => _$PrescriptionPreviewToJson(this);
}
