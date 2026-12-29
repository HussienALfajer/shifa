// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_version.dart';

part 'send_teeth_request.g.dart';

@JsonSerializable()
class SendTeethRequest {
  const SendTeethRequest({
    required this.commandId,
    required this.expectVersion,
    required this.versions,
  });

  factory SendTeethRequest.fromJson(Map<String, Object?> json) =>
      _$SendTeethRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final List<ToothVersion> versions;

  Map<String, Object?> toJson() => _$SendTeethRequestToJson(this);
}
