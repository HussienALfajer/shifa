// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'write_teeth_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WriteTeethRequest _$WriteTeethRequestFromJson(Map<String, dynamic> json) =>
    WriteTeethRequest(
      commands: (json['commands'] as List<dynamic>)
          .map((e) => ToothCommand.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$WriteTeethRequestToJson(WriteTeethRequest instance) =>
    <String, dynamic>{'commands': instance.commands};
