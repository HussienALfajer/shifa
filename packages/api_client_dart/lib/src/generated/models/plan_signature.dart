// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signature_stroke.dart';

part 'plan_signature.g.dart';

@JsonSerializable()
class PlanSignature {
  const PlanSignature({required this.strokes});

  factory PlanSignature.fromJson(Map<String, Object?> json) =>
      _$PlanSignatureFromJson(json);

  final List<SignatureStroke> strokes;

  Map<String, Object?> toJson() => _$PlanSignatureToJson(this);
}
