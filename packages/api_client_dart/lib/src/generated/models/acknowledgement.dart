// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'acknowledgement.g.dart';

@JsonSerializable()
class Acknowledgement {
  const Acknowledgement({required this.at, required this.reason});

  factory Acknowledgement.fromJson(Map<String, Object?> json) =>
      _$AcknowledgementFromJson(json);

  final DateTime at;
  final String reason;

  Map<String, Object?> toJson() => _$AcknowledgementToJson(this);
}
