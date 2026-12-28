// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'applied_tooth_command.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppliedToothCommand _$AppliedToothCommandFromJson(Map<String, dynamic> json) =>
    AppliedToothCommand(
      commandId: json['commandId'] as String,
      teeth: json['teeth'] as List<dynamic>,
    );

Map<String, dynamic> _$AppliedToothCommandToJson(
  AppliedToothCommand instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'teeth': instance.teeth,
};
