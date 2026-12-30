// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_answer_patient.dart';
import 'money.dart';
import 'review_action.dart';
import 'review_cause.dart';
import 'review_invoice.dart';
import 'review_treatment.dart';

part 'review_row.g.dart';

@JsonSerializable()
class ReviewRow {
  const ReviewRow({
    required this.allowed,
    required this.branchId,
    required this.cause,
    required this.day,
    required this.id,
    required this.invoice,
    required this.patient,
    required this.treatment,
    this.amount,
  });

  factory ReviewRow.fromJson(Map<String, Object?> json) =>
      _$ReviewRowFromJson(json);

  final List<ReviewAction> allowed;
  @JsonKey(includeIfNull: false)
  final Money? amount;
  final String branchId;
  final ReviewCause cause;
  final String day;
  final String id;
  @JsonKey(includeIfNull: true)
  final ReviewInvoice? invoice;
  final AppAnswerPatient patient;
  final ReviewTreatment treatment;

  Map<String, Object?> toJson() => _$ReviewRowToJson(this);
}
