// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_created.g.dart';

@JsonSerializable()
class OfflineCreated {
  const OfflineCreated({
    this.appointmentId,
    this.invoiceId,
    this.patientId,
    this.receiptId,
  });

  factory OfflineCreated.fromJson(Map<String, Object?> json) =>
      _$OfflineCreatedFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  @JsonKey(includeIfNull: false)
  final String? invoiceId;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  @JsonKey(includeIfNull: false)
  final String? receiptId;

  Map<String, Object?> toJson() => _$OfflineCreatedToJson(this);
}
