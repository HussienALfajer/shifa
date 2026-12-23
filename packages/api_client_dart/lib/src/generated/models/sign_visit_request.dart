// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sign_visit_request.g.dart';

@JsonSerializable()
class SignVisitRequest {
  const SignVisitRequest({
    required this.expectServices,
    required this.expectVersion,
  });

  factory SignVisitRequest.fromJson(Map<String, Object?> json) =>
      _$SignVisitRequestFromJson(json);

  final String expectServices;
  final int expectVersion;

  Map<String, Object?> toJson() => _$SignVisitRequestToJson(this);
}
