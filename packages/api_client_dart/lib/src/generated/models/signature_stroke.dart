// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'signature_stroke.g.dart';

@JsonSerializable()
class SignatureStroke {
  const SignatureStroke({required this.points});

  factory SignatureStroke.fromJson(Map<String, Object?> json) =>
      _$SignatureStrokeFromJson(json);

  final List<int> points;

  Map<String, Object?> toJson() => _$SignatureStrokeToJson(this);
}
