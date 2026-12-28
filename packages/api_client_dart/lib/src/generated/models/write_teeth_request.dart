// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_command.dart';

part 'write_teeth_request.g.dart';

@JsonSerializable()
class WriteTeethRequest {
  const WriteTeethRequest({required this.commands});

  factory WriteTeethRequest.fromJson(Map<String, Object?> json) =>
      _$WriteTeethRequestFromJson(json);

  final List<ToothCommand> commands;

  Map<String, Object?> toJson() => _$WriteTeethRequestToJson(this);
}
